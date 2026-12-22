#include "projetpilote/core/casualty_estimator.hpp"

#include "projetpilote/core/scenario.hpp"

#include <gtest/gtest.h>

namespace projetpilote::core {

namespace {
Scenario single(double lat, double lon, double yield_kt) {
    return Scenario{"test", {{{lat, lon}, yield_kt, BurstType::Air, ""}}};
}
}  // namespace

TEST(CasualtyEstimator, EmptyScenario_ReturnsZero) {
    const auto e = estimate_casualties(Scenario{"vide", {}}, {});
    EXPECT_DOUBLE_EQ(e.affected_population, 0.0);
    EXPECT_DOUBLE_EQ(e.estimated_fatalities, 0.0);
}

TEST(CasualtyEstimator, SingleStrike_ProducesPositiveEstimate) {
    const auto e = estimate_casualties(single(45.5, -73.5, 100.0), {});
    EXPECT_GT(e.affected_population, 0.0);
    EXPECT_GT(e.estimated_fatalities, 0.0);
    EXPECT_GT(e.affected_area_km2, 0.0);
}

TEST(CasualtyEstimator, FatalitiesNeverExceedAffected) {
    const auto e = estimate_casualties(single(45.5, -73.5, 500.0), {});
    EXPECT_LE(e.estimated_fatalities, e.affected_population);
}

TEST(CasualtyEstimator, BiggerYield_AffectsMorePeople) {
    const auto small = estimate_casualties(single(45.5, -73.5, 15.0), {});
    const auto big = estimate_casualties(single(45.5, -73.5, 1000.0), {});
    EXPECT_GT(big.affected_population, small.affected_population);
}

TEST(CasualtyEstimator, OverlappingStrikes_NoDoubleCounting) {
    // Deux détonations identiques au MÊME point : la population affectée
    // doit rester celle d'une seule (l'union, pas la somme).
    Scenario one = single(45.5, -73.5, 100.0);
    Scenario two = single(45.5, -73.5, 100.0);
    two.detonations.push_back(two.detonations.front());  // doublon exact

    const auto e_one = estimate_casualties(one, {});
    const auto e_two = estimate_casualties(two, {});

    EXPECT_NEAR(e_two.affected_population, e_one.affected_population,
                e_one.affected_population * 0.01);
    EXPECT_NEAR(e_two.affected_area_km2, e_one.affected_area_km2,
                e_one.affected_area_km2 * 0.01);
}

TEST(CasualtyEstimator, SeparateStrikes_AffectMoreThanOne) {
    Scenario s = single(45.5, -73.5, 100.0);
    s.detonations.push_back({{46.5, -71.0}, 100.0, BurstType::Air, ""});
    const auto two = estimate_casualties(s, {});
    const auto one = estimate_casualties(single(45.5, -73.5, 100.0), {});
    EXPECT_GT(two.affected_area_km2, one.affected_area_km2);
}

TEST(OrderOfMagnitude, RoundsToTwoSignificantDigits) {
    EXPECT_DOUBLE_EQ(to_order_of_magnitude(0.0), 0.0);
    EXPECT_DOUBLE_EQ(to_order_of_magnitude(12345.0), 12000.0);
    EXPECT_DOUBLE_EQ(to_order_of_magnitude(987.0), 990.0);
}

}  // namespace projetpilote::core
