using MailKit.Net.Smtp;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using MimeKit;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Emails;

// Sends the emails that are due, oldest first, newsletters last. A failure is retried later (1, 5, 15, 60, then
// 240 minutes); after six attempts the email is marked Failed. The error is kept, never the address in logs.
public sealed class EmailOutboxSender(
    AppDbContext db, IOptions<EmailOptions> options, TimeProvider clock, ILogger<EmailOutboxSender> logger)
{
    public const int MaxAttempts = 6;
    private const int BatchSize = 20;

    // Longer than sending one email takes
    private static readonly TimeSpan ClaimDuration = TimeSpan.FromMinutes(10);

    // Returns how many were sent
    public async Task<int> SendDueAsync(CancellationToken ct)
    {
        var email = options.Value;
        if (!email.IsConfigured)
            return 0;

        var now = clock.GetUtcNow().UtcDateTime;
        var due = await db.EmailOutbox
            .Where(m => m.Status == EmailStatus.Pending && m.NextAttemptAtUtc <= now)
            .OrderBy(m => m.Kind == EmailKind.Newsletter)
            .ThenBy(m => m.Id)
            .Take(BatchSize)
            .ToListAsync(ct);
        if (due.Count == 0)
            return 0;

        var fromName = string.IsNullOrWhiteSpace(email.FromName)
            ? await db.StoreSettings.Select(s => s.StoreName).SingleAsync(ct)
            : email.FromName;

        using var smtp = new SmtpClient();
        try
        {
            // IsConfigured above guarantees a host
            await smtp.ConnectAsync(email.Host!, email.Port, email.Security, ct);
            if (!string.IsNullOrEmpty(email.Username))
                await smtp.AuthenticateAsync(email.Username, email.Password ?? "", ct);
        }
        catch (Exception error) when (error is not OperationCanceledException)
        {
            foreach (var message in due)
                if (await ClaimAsync(message, ct))
                    RecordFailure(message, error);
            await db.SaveChangesAsync(ct);
            return 0;
        }

        var sent = 0;
        foreach (var message in due)
        {
            if (!await ClaimAsync(message, ct))
                continue;

            try
            {
                await smtp.SendAsync(ToMime(message, new MailboxAddress(fromName, email.FromAddress)), ct);
                message.Attempts++;
                message.Status = EmailStatus.Sent;
                message.SentAtUtc = clock.GetUtcNow().UtcDateTime;
                sent++;
            }
            catch (Exception error) when (error is not OperationCanceledException)
            {
                RecordFailure(message, error);
            }

            // Saved one by one, and even while the API is stopping, so an email that went out isn't sent again
            await db.SaveChangesAsync(CancellationToken.None);

            // The connection broke. The rest are still due, and the next round connects again.
            if (!smtp.IsConnected)
                break;
        }

        await smtp.DisconnectAsync(quit: true, ct);
        return sent;
    }

    // One sender gets the email, because only the first to ask still finds the time it read. If that sender dies
    // before saving how it went, the email is due again after the claim: it may go out twice, but is never lost.
    private async Task<bool> ClaimAsync(EmailOutboxMessage message, CancellationToken ct)
    {
        var claimedUntil = clock.GetUtcNow().UtcDateTime + ClaimDuration;
        return await db.EmailOutbox
            .Where(m => m.Id == message.Id && m.Status == EmailStatus.Pending && m.NextAttemptAtUtc == message.NextAttemptAtUtc)
            .ExecuteUpdateAsync(s => s.SetProperty(m => m.NextAttemptAtUtc, claimedUntil), ct) == 1;
    }

    private void RecordFailure(EmailOutboxMessage message, Exception error)
    {
        message.Attempts++;
        message.LastError = error.Message.Length <= 1000 ? error.Message : error.Message[..1000];
        if (message.Attempts >= MaxAttempts)
            message.Status = EmailStatus.Failed;
        else
            message.NextAttemptAtUtc = clock.GetUtcNow().UtcDateTime + RetryDelay(message.Attempts);

        logger.LogWarning(error, "Email {EmailId} ({Kind}) failed on attempt {Attempt}", message.Id, message.Kind, message.Attempts);
    }

    private static TimeSpan RetryDelay(int attempts) => attempts switch
    {
        1 => TimeSpan.FromMinutes(1),
        2 => TimeSpan.FromMinutes(5),
        3 => TimeSpan.FromMinutes(15),
        4 => TimeSpan.FromHours(1),
        _ => TimeSpan.FromHours(4),
    };

    private static MimeMessage ToMime(EmailOutboxMessage message, MailboxAddress from)
    {
        var mime = new MimeMessage { Subject = message.Subject };
        mime.From.Add(from);
        mime.To.Add(MailboxAddress.Parse(message.ToAddress));
        if (message.ReplyToAddress is not null)
            mime.ReplyTo.Add(MailboxAddress.Parse(message.ReplyToAddress));
        if (message.UnsubscribeUrl is not null)
        {
            // RFC 8058 one-click unsubscribe: mail apps show an Unsubscribe button that POSTs to the link
            mime.Headers.Add("List-Unsubscribe", $"<{message.UnsubscribeUrl}>");
            mime.Headers.Add("List-Unsubscribe-Post", "List-Unsubscribe=One-Click");
        }
        mime.Body = new BodyBuilder { HtmlBody = message.HtmlBody, TextBody = message.TextBody }.ToMessageBody();
        return mime;
    }
}
