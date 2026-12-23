export const API_URL = "https://api.sleeper.app/v1";

/** Sleeper's schedule and projection endpoints live outside /v1. The /v1 versions return empty objects. */
export const SLEEPER_DATA_URL = "https://api.sleeper.app";

/**
 * Known league IDs by season. New seasons do NOT need to be added here: they are
 * found automatically (see sleeper/seasons.ts). At least one entry must remain as
 * the starting point for that lookup.
 */
export const LEAGUE_IDS: Record<string, string> = {
    "2026": "1389721079664095232",
    "2025": "1252641737180991488",
    "2024": "1124775528692629504",
};

/** The Koogler Bowl: 9th vs 10th place, combined score over these two weeks. */
export const KOOGLER_MATCHUP_ID = 999;
export const KOOGLER_FIRST_WEEK = 16;
export const KOOGLER_LAST_WEEK = 17;
