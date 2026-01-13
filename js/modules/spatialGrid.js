export class SpatialGrid {
    constructor(cellSize = 40) {
        this.cellSize = cellSize;
        this.cells = new Map();
    }

    clear() {
        this.cells.clear();
    }

    _key(ix, iz) {
        return `${ix},${iz}`;
    }

    _coords(value) {
        return Math.floor(value / this.cellSize);
    }

    insert(item, bounds) {
        if (!bounds) return;
        const minX = this._coords(bounds.minX);
        const maxX = this._coords(bounds.maxX);
        const minZ = this._coords(bounds.minZ);
        const maxZ = this._coords(bounds.maxZ);

        for (let ix = minX; ix <= maxX; ix++) {
            for (let iz = minZ; iz <= maxZ; iz++) {
                const key = this._key(ix, iz);
                if (!this.cells.has(key)) {
                    this.cells.set(key, new Set());
                }
                this.cells.get(key).add(item);
            }
        }
    }

    queryCircle(x, z, radius) {
        const results = new Set();
        const minX = this._coords(x - radius);
        const maxX = this._coords(x + radius);
        const minZ = this._coords(z - radius);
        const maxZ = this._coords(z + radius);

        for (let ix = minX; ix <= maxX; ix++) {
            for (let iz = minZ; iz <= maxZ; iz++) {
                const key = this._key(ix, iz);
                if (this.cells.has(key)) {
                    this.cells.get(key).forEach(item => results.add(item));
                }
            }
        }
        return Array.from(results);
    }
}

export default SpatialGrid;
