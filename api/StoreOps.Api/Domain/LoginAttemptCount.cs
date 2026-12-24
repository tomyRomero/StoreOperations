namespace StoreOps.Api.Domain;

// How often a password was tried for one email address, whether or not an account has it
public class LoginAttemptCount
{
    // SHA-256 of the email, so the table never says who tried to sign in
    public required string EmailHash { get; set; }
    public int Count { get; set; }

    // When counting starts over: the end of the window, or of the lock once the count reached the limit
    public DateTime EndsAtUtc { get; set; }
}
