#include "projetpilote/core/nuclear_effects.hpp"

#include "projetpilote/core/weapon.hpp"

#include <gtest/gtest.h>

namespace projetpilote::core {

namespace {
double radius_of(const std::vector<EffectRing>& rings, EffectType t) {
    for (const auto& r : rings) {
        if (r.type == t) return r.radius_m;
    }
    return -1.0;
}
}  // namespace

TEST(NuclearEffects, LittleBoy_FireballRadius_MatchesGlasstoneDolan) {
    // W = 15 kt, air : r = 0,07 * 15^0,40 km = 0,2098... km ≈ 210 m
    const auto rings = effect_rings(15.0, BurstType::Air);
    EXPECT_NEAR(radius_of(rings, EffectType::Fireball), 210.0, 5.0);
}

TEST(NuclearEffects, ProducesFourDistinctEffects) {
    const auto rings = effect_rings(15.0, BurstType::Air);
    EXPECT_EQ(rings.size(), 4u);
}

TEST(NuclearEffects, BiggerYield_ProducesBiggerFireball) {
    const double small = radius_of(effect_rings(15.0, BurstType::Air),
                                   EffectType::Fireball);
    const double big = radius_of(effect_rings(50000.0, BurstType::Air),
                                 EffectType::Fireball);
    EXPECT_GT(big, small);
}

TEST(NuclearEffects, SurfaceBurst_ReducesThermalVsAirBurst) {
    const double air = radius_of(effect_rings(1000.0, BurstType::Air),
                                 EffectType::Thermal);
    const double surface = radius_of(effect_rings(1000.0, BurstType::Surface),
                                     EffectType::Thermal);
    EXPECT_LT(surface, air);
}

TEST(NuclearEffects, FireballIsAlwaysMaximallyLethal) {
    for (const auto& r : effect_rings(100.0, BurstType::Air)) {
        if (r.type == EffectType::Fireball) {
            EXPECT_DOUBLE_EQ(r.lethality, 1.0);
        }
        EXPECT_GE(r.lethality, 0.0);
        EXPECT_LE(r.lethality, 1.0);
    }
}

TEST(NuclearEffects, WeaponOverload_UsesCatalogYield) {
    const Weapon fat_man{"fat_man", "Fat Man", "É.-U.", "1945", 21.0};
    const auto a = effect_rings(fat_man, BurstType::Air);
    const auto b = effect_rings(21.0, BurstType::Air);
    EXPECT_EQ(a.size(), b.size());
}

}  // namespace projetpilote::core
