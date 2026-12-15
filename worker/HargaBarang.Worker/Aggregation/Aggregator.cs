namespace HargaBarang.Worker.Aggregation;

/// <summary>
/// Turns raw PriceCatcher rows into what the database keeps: the newest price per item per shop,
/// plus national daily, state weekly and district monthly statistics.
/// </summary>
public static class Aggregator
{
    /// <summary>Anything at or above this is a data error (and would not fit numeric(10,2)).</summary>
    public const decimal MaxPrice = 100_000m;

    /// <param name="allRows">Every row from the month files that were read this run.</param>
    /// <param name="lastImported">Newest date already in the database, or null on the first run.</param>
    /// <param name="premises">Premise lookup, used for state and district.</param>
    public static AggregateResult Build(
        IReadOnlyList<PriceRow> allRows,
        DateOnly? lastImported,
        IReadOnlyDictionary<int, PremiseLookup> premises)
    {
        var valid = allRows.Where(r => r.Price > 0 && r.Price < MaxPrice).ToList();
        var fresh = lastImported is { } last ? valid.Where(r => r.Date > last).ToList() : valid;

        var latest = fresh
            .GroupBy(r => (r.ItemCode, r.PremiseCode))
            .Select(g => g.MaxBy(r => r.Date)!)
            .Select(r => new LatestPrice(r.ItemCode, r.PremiseCode, r.Price, r.Date))
            .ToList();

        // Periods touched by new rows are recomputed from ALL rows in that period,
        // so a week or month is never stored half-counted.
        var days = fresh.Select(r => r.Date).ToHashSet();
        var weeks = fresh.Select(r => WeekStart(r.Date)).ToHashSet();
        var months = fresh.Select(r => MonthStart(r.Date)).ToHashSet();

        var national = valid
            .Where(r => days.Contains(r.Date))
            .GroupBy(r => (r.ItemCode, r.Date))
            .Select(g =>
            {
                var s = Stats(g.Select(r => r.Price));
                return new NationalDaily(g.Key.ItemCode, g.Key.Date, s.Avg, s.Min, s.Max, s.Median, s.N);
            })
            .OrderBy(n => n.ItemCode).ThenBy(n => n.Date)
            .ToList();

        var located = valid
            .Select(r => (Row: r, Premise: premises.GetValueOrDefault(r.PremiseCode)))
            .Where(x => !string.IsNullOrWhiteSpace(x.Premise?.State))
            .ToList();

        var stateWeekly = located
            .Where(x => weeks.Contains(WeekStart(x.Row.Date)))
            .GroupBy(x => (x.Row.ItemCode, State: x.Premise!.State!, Week: WeekStart(x.Row.Date)))
            .Select(g =>
            {
                var s = Stats(g.Select(x => x.Row.Price));
                return new StateWeekly(g.Key.ItemCode, g.Key.State, g.Key.Week, s.Avg, s.Min, s.Max, s.N);
            })
            .ToList();

        var districtMonthly = located
            .Where(x => !string.IsNullOrWhiteSpace(x.Premise!.District))
            .Where(x => months.Contains(MonthStart(x.Row.Date)))
            .GroupBy(x => (x.Row.ItemCode, State: x.Premise!.State!, District: x.Premise!.District!, Month: MonthStart(x.Row.Date)))
            .Select(g =>
            {
                var s = Stats(g.Select(x => x.Row.Price));
                return new DistrictMonthly(g.Key.ItemCode, g.Key.State, g.Key.District, g.Key.Month, s.Avg, s.Min, s.Max, s.N);
            })
            .ToList();

        return new AggregateResult(latest, national, stateWeekly, districtMonthly);
    }

    /// <summary>The Monday on or before <paramref name="date"/>.</summary>
    public static DateOnly WeekStart(DateOnly date) => date.AddDays(-(((int)date.DayOfWeek + 6) % 7));

    public static DateOnly MonthStart(DateOnly date) => new(date.Year, date.Month, 1);

    private static decimal Round(decimal v) => Math.Round(v, 2, MidpointRounding.AwayFromZero);

    private static (decimal Avg, decimal Min, decimal Max, decimal Median, int N) Stats(IEnumerable<decimal> prices)
    {
        var sorted = prices.OrderBy(p => p).ToArray();
        var n = sorted.Length;
        var median = n % 2 == 1 ? sorted[n / 2] : (sorted[n / 2 - 1] + sorted[n / 2]) / 2;
        return (Round(sorted.Average()), Round(sorted[0]), Round(sorted[^1]), Round(median), n);
    }
}
