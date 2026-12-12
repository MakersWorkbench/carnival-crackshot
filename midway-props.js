// Midway Two props (models/midway2-props.glb, built by Assets/Booth/Midway Two/midway2_props.py):
// the game items on each walnut counter, the Axe Marks felling axe, and the floor dressing sets.
// One container per app, shared by every booth that asks; each node() call instantiates a copy and
// keeps only the named node.
import { Asset } from "playcanvas";
import propsUrl from "./models/midway2-props.glb?url";

const shared = new WeakMap();

export function midwayProps(app, fetchModel) {
    let pack = shared.get(app);
    if (!pack) {
        const asset = new Asset("Midway 2 props", "container", { url: propsUrl, filename: "midway2-props.glb" });
        const ready = fetchModel(propsUrl).then(url => new Promise((resolve, reject) => {
            asset.file = { url, filename: "midway2-props.glb" };
            asset.once("error", reject);
            asset.once("load", () => resolve(asset));
            app.assets.add(asset); app.assets.load(asset);
        }));
        pack = { asset, ready, count: 0 };
        shared.set(app, pack);
    }
    pack.count++;
    let released = false;
    return {
        ready: pack.ready,
        // Resolves to the named node (detached, ready to add), or null once released or if missing.
        node(name) {
            return pack.ready.then(asset => {
                if (released) return null;
                const all = asset.resource.instantiateRenderEntity();
                const n = all.findByName(name);
                if (n) n.parent.removeChild(n);   // the caller adds it (it then goes with its booth) or destroys it
                all.destroy();
                return n;
            });
        },
        release() {
            if (released) return;
            released = true;
            if (--pack.count === 0) { app.assets.remove(pack.asset); pack.asset.unload(); shared.delete(app); }
        }
    };
}
