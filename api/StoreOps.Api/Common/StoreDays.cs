namespace StoreOps.Api.Common;

// The store's calendar. A day is a day in the store's time zone, so an order at 11 pm in New York counts for
// that day, not the next one in UTC.
public static class StoreDays
{
    public static DateOnly Of(DateTime utc, TimeZoneInfo zone) => DateOnly.FromDateTime(TimeZoneInfo.ConvertTimeFromUtc(utc, zone));

    // Midnight in the store's time zone, as UTC. Where the clocks jump forward at midnight that
    // midnight doesn't exist, and the day starts at the first minute that does.
    public static DateTime StartUtc(DateOnly day, TimeZoneInfo zone)
    {
        var start = day.ToDateTime(TimeOnly.MinValue);
        while (zone.IsInvalidTime(start))
            start = start.AddMinutes(1);
        return TimeZoneInfo.ConvertTimeToUtc(start, zone);
    }
}
