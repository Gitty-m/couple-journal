import { mapTileService } from '../services/mapTiles.service.js';

// The browser may keep a tile for a week. Private: tiles need sign-in, like the photos on them.
const TILE_OPTIONS = { cacheControl: false, headers: { 'Cache-Control': 'private, max-age=604800' } };

export const mapController = {
  async tile(req, res) {
    const { z, x, y } = req.params;
    res.sendFile(await mapTileService.tilePath(z, x, y), TILE_OPTIONS);
  },
};
