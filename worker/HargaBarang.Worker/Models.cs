namespace HargaBarang.Worker;

/// <summary>One observed price from a PriceCatcher month file.</summary>
public readonly record struct PriceRow(DateOnly Date, int PremiseCode, int ItemCode, decimal Price);

public sealed record ItemLookup(int ItemCode, string Name, string? Unit, string? ItemGroup, string? ItemCategory);

public sealed record PremiseLookup(
    int PremiseCode, string Name, string? Address, string? PremiseType, string? State, string? District);

public sealed record LatestPrice(int ItemCode, int PremiseCode, decimal Price, DateOnly PriceDate);

public sealed record NationalDaily(
    int ItemCode, DateOnly Date, decimal Avg, decimal Min, decimal Max, decimal Median, int N);

public sealed record StateWeekly(
    int ItemCode, string State, DateOnly WeekStart, decimal Avg, decimal Min, decimal Max, int N);

public sealed record DistrictMonthly(
    int ItemCode, string State, string District, DateOnly Month, decimal Avg, decimal Min, decimal Max, int N);

public sealed record AggregateResult(
    IReadOnlyList<LatestPrice> Latest,
    IReadOnlyList<NationalDaily> National,
    IReadOnlyList<StateWeekly> StateWeekly,
    IReadOnlyList<DistrictMonthly> DistrictMonthly);
