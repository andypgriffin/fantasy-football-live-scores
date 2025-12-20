import axios from "axios";
import { writeFile, readFile } from "fs/promises";
import { join } from "path";
import { API_URL } from "../data/constants.js";
export async function getPlayers() {
    const response = await axios.get(`${API_URL}/players/nfl`);
    return response.data;
}
export async function savePlayers() {
    const playerData = await getPlayers();
    const filePath = join(process.cwd(), "src/data/players.json");
    await writeFile(filePath, JSON.stringify(playerData, null, 2), "utf-8");
    console.log(`Players data saved to ${filePath}`);
}
export async function loadPlayers() {
    const filePath = join(process.cwd(), "src/data/players.json");
    const fileContent = await readFile(filePath, "utf-8");
    return JSON.parse(fileContent);
}
//# sourceMappingURL=get-players.js.map