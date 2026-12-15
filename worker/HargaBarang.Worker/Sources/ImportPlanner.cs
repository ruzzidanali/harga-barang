using HargaBarang.Worker.Aggregation;

namespace HargaBarang.Worker.Sources;

public sealed record YearMonth(int Year, int Month)
{
    public DateOnly First => new(Year, Month, 1);

    public YearMonth Previous() => Month == 1 ? new YearMonth(Year - 1, 12) : new YearMonth(Year, Month - 1);

    public YearMonth Next() => Month == 12 ? new YearMonth(Year + 1, 1) : new YearMonth(Year, Month + 1);

    public static YearMonth Of(DateOnly d) => new(d.Year, d.Month);

    public override string ToString() => $"{Year:D4}-{Month:D2}";
}

public static class ImportPlanner
{
    private const int MaxMonths = 12;

    /// <summary>Which month files to download this run, oldest first.</summary>
    public static IReadOnlyList<YearMonth> MonthsToRead(DateOnly today, DateOnly? lastImported)
    {
        var current = YearMonth.Of(today);
        var oldestAllowed = current;
        for (var i = 1; i < MaxMonths; i++) oldestAllowed = oldestAllowed.Previous();

        // Start at the month holding the Monday of the first new day's week, so that week is recomputed whole.
        var start = lastImported is { } last ? YearMonth.Of(Aggregator.WeekStart(last.AddDays(1))) : oldestAllowed;
        if (lastImported is not null && today.Day <= 7)
        {
            var prev = current.Previous();
            if (prev.First < start.First) start = prev;
        }
        if (start.First < oldestAllowed.First) start = oldestAllowed;

        var months = new List<YearMonth>();
        for (var m = start; m.First <= current.First; m = m.Next()) months.Add(m);
        return months;
    }
}
