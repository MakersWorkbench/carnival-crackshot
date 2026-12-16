// The two opaque murals in stadium-passage.js are 22.58 m long and 5.24 m
// high. Use a slightly smaller rectangle so silhouettes at either end survive.
export const passageCenter = -.3, wallOffset = 2.24;

export function behindMural(eye, {center, halfExtents: h}) {
    const side = center.x > passageCenter ? 1 : -1;
    const wall = passageCenter + side * wallOffset;
    const toWall = side * (wall - eye.x);
    const near = side * (center.x - eye.x) - h.x;
    if (toWall <= .05 || near <= toWall + .05) return false;

    // Bound all eight corners projected onto the wall plane. For a negative
    // offset the nearer face projects lower, for a positive one it projects higher.
    const a = toWall / near, b = toWall / (near + 2 * h.x);
    const dz = center.z - eye.z, dy = center.y - eye.y;
    return eye.z + (dz - h.z) * (dz < h.z ? a : b) > 19.05 &&
        eye.z + (dz + h.z) * (dz > -h.z ? a : b) < 41.47 &&
        eye.y + (dy - h.y) * (dy < h.y ? a : b) > .05 &&
        eye.y + (dy + h.y) * (dy > -h.y ? a : b) < 5.19;
}

export function installPassageCulling(world, playerCamera) {
    function visible(camera) {
        if (!camera.frustumCulling) return true;
        const bounds = this.aabb;
        return camera.frustum.containsAabb(bounds) &&
            (camera.node !== playerCamera || !behindMural(playerCamera.getPosition(), bounds));
    }
    for (const render of world.findComponents("render")) {
        if (!render.enabled) continue;
        for (const mi of render.meshInstances) {
            if (mi.cull && !mi.isVisibleFunc) mi.isVisibleFunc = visible;
        }
    }
}
