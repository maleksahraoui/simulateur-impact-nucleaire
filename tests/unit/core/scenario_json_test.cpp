#include "projetpilote/core/scenario_json.hpp"

#include "projetpilote/core/casualty_estimator.hpp"
#include "projetpilote/core/scenario.hpp"

#include <gtest/gtest.h>

namespace projetpilote::core {

namespace {
Scenario sample() {
    Scenario s;
    s.name = "Montreal";
    s.detonations.push_back({{45.50, -73.57}, 15.0, BurstType::Air, "little_boy"});
    s.detonations.push_back({{45.52, -73.55}, 1000.0, BurstType::Surface, "tsar"});
    return s;
}
}  // namespace

TEST(ScenarioJson, RoundTrip_PreservesDetonations) {
    const Scenario original = sample();
    const nlohmann::json j = scenario_to_json(original);
    const Scenario back = scenario_from_json(j);

    ASSERT_EQ(back.detonations.size(), original.detonations.size());
    EXPECT_EQ(back.name, original.name);
    for (std::size_t i = 0; i < original.detonations.size(); ++i) {
        const auto& a = original.detonations[i];
        const auto& b = back.detonations[i];
        EXPECT_DOUBLE_EQ(b.center.lat, a.center.lat);
        EXPECT_DOUBLE_EQ(b.center.lon, a.center.lon);
        EXPECT_DOUBLE_EQ(b.yield_kt, a.yield_kt);
        EXPECT_EQ(b.burst, a.burst);
        EXPECT_EQ(b.weapon_id, a.weapon_id);
    }
}

TEST(ScenarioJson, FromJson_ToleratesMissingOptionalFields) {
    const auto j = nlohmann::json::parse(
        R"({"detonations":[{"center":{"lat":45.5,"lon":-73.5},"yield_kt":20.0}]})");
    const Scenario s = scenario_from_json(j);
    ASSERT_EQ(s.detonations.size(), 1u);
    EXPECT_EQ(s.detonations[0].burst, BurstType::Air);  // défaut
    EXPECT_TRUE(s.detonations[0].weapon_id.empty());
}

TEST(CasualtyEstimator, ThreeTiers_SumToAffectedPopulation) {
    const Scenario s{"t", {{{45.5, -73.5}, 200.0, BurstType::Air, ""}}};
    const auto e = estimate_casualties(s, {});
    EXPECT_GT(e.severe_injuries, 0.0);
    EXPECT_GT(e.light_injuries, 0.0);
    // Les trois niveaux somment (par construction) à la population affectée.
    const double sum = e.estimated_fatalities + e.severe_injuries + e.light_injuries;
    EXPECT_NEAR(sum, e.affected_population, e.affected_population * 1e-6);
}

}  // namespace projetpilote::core
