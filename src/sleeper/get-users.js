import axios from "axios";
import { API_URL } from "../data/constants.js";
export async function getUsers(leagueId) {
    const response = await axios.get(`${API_URL}/league/${leagueId}/users`);
    return response.data;
}
//# sourceMappingURL=get-users.js.map