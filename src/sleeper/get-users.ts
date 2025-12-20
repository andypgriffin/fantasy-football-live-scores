import axios from "axios";
import { API_URL } from "../data/constants.js";


export async function getUsers(leagueId: string) {
    const response = await axios.get(`${API_URL}/league/${leagueId}/users`);
    return response.data;
}
