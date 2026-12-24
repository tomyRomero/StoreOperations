using System.Security.Cryptography;
using System.Text;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;
using StoreOps.Api.Data;
using StoreOps.Api.Domain;

namespace StoreOps.Api.Auth.Services;

public sealed class LoginThrottleOptions
{
    public int AttemptThreshold { get; set; } = 5;
    public TimeSpan AttemptWindow { get; set; } = TimeSpan.FromMinutes(15);
    public TimeSpan LockoutDuration { get; set; } = TimeSpan.FromMinutes(15);
}

// Per-account protection against password guessing, the complement to the per-IP rate limiter:
// a credential-stuffing attack spread over many IPs still hits the same account. Attempts are
// counted per email address whether or not an account exists, so the lockout can't be used to
// find out which emails are registered.
//
// The window is fixed from the first attempt, not sliding, so one guess every few minutes can't
// keep a window alive forever. A running lock isn't extended either: the account holder waits it out once.
public sealed class LoginThrottle(AppDbContext db, TimeProvider clock, IOptions<LoginThrottleOptions> options)
{
    private readonly LoginThrottleOptions _options = options.Value;

    // Called before the password is checked, so guesses sent all at once can't get past the count. Returns when
    // the lock ends if there is one: the attempt is then refused.
    public async Task<DateTimeOffset?> CountAttemptAsync(string email, CancellationToken ct)
    {
        var hash = Hash(email);
        var now = clock.GetUtcNow().UtcDateTime;
        var windowEnds = now + _options.AttemptWindow;
        var lockEnds = now + _options.LockoutDuration;
        var threshold = _options.AttemptThreshold;

        // One statement, so the database counts attempts made at the same moment one after another
        var counted = await db.LoginAttemptCounts
            .Where(a => a.EmailHash == hash && (a.EndsAtUtc <= now || a.Count < threshold))
            .ExecuteUpdateAsync(s => s
                .SetProperty(a => a.Count, a => a.EndsAtUtc <= now ? 1 : a.Count + 1)
                .SetProperty(a => a.EndsAtUtc, a =>
                    a.EndsAtUtc <= now ? windowEnds : a.Count + 1 == threshold ? lockEnds : a.EndsAtUtc), ct);
        if (counted == 1)
            return null;
        if (await LockedUntilAsync(email, ct) is { } lockedUntil)
            return lockedUntil;

        var first = db.LoginAttemptCounts.Add(new LoginAttemptCount { EmailHash = hash, Count = 1, EndsAtUtc = windowEnds });
        try
        {
            await db.SaveChangesAsync(ct);
            return null;
        }
        catch (DbUpdateException error) when (error.IsUniqueViolation())
        {
            // Another first attempt came at the same moment, so there's a row to count on now
            first.State = EntityState.Detached;
            return await CountAttemptAsync(email, ct);
        }
    }

    public async Task<DateTimeOffset?> LockedUntilAsync(string email, CancellationToken ct)
    {
        var hash = Hash(email);
        var now = clock.GetUtcNow().UtcDateTime;
        return await db.LoginAttemptCounts
            .Where(a => a.EmailHash == hash && a.Count >= _options.AttemptThreshold && a.EndsAtUtc > now)
            .Select(a => (DateTime?)a.EndsAtUtc)
            .SingleOrDefaultAsync(ct);
    }

    // After a successful sign-in, so someone who finally remembers their password starts from zero, and after a
    // password reset: whoever was guessing no longer knows the password, so the lock ends too
    public async Task ClearAsync(string email, CancellationToken ct)
    {
        var hash = Hash(email);
        await db.LoginAttemptCounts.Where(a => a.EmailHash == hash).ExecuteDeleteAsync(ct);
    }

    private static string Hash(string email) =>
        Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(email.Trim().ToUpperInvariant())));
}
