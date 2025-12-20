import axios from "axios";
import { API_URL, LEAGUE_ID } from "../data/constants.js";

export async function getMatchups(week: number) {
    const response = await axios.get(`${API_URL}/league/${LEAGUE_ID}/matchups/${week}`);
    return response.data;
}

