const artwork = import.meta.glob("./models/paper-*.svg", { eager:true, query:"?raw", import:"default" });
const names = {"grizzly-bear-v3":"Grizzly bear", "mascot-provisional":"Carnival mascot", lightning:"Lightning bolt"};
// Full-magazine allowances calibrated against complete rounds on each silhouette.
const ammunition = {
    alligator:65, deer:123, duck:101, eagle:76, fish:82, "grizzly-bear-v3":119,
    heart:164, hog:105, horse:87, horseshoe:165, kraken:161, lightning:82,
    "mascot-provisional":192, rodent:62, snake:101, squirrel:155, star:108, tank:90
};
export const prints = Object.entries(artwork).map(([file, art]) => {
    const id = file.match(/paper-(.+)\.svg$/)[1];
    return { id, art, magazine:ammunition[id], name:names[id] ?? id[0].toUpperCase()+id.slice(1) };
});

export function drawPrint(ctx, print) {
    const svg = new DOMParser().parseFromString(print.art,"image/svg+xml").documentElement;
    const shape = svg.querySelector("#Shootable_silhouette");
    const outline = shape.getAttribute("d") ?? "M"+shape.getAttribute("points").trim().split(/\s+/).join(" L")+" Z";
    // Fit the longest printed dimension to two thirds of the eight-inch sheet.
    document.body.append(svg);
    const bounds = shape.getBBox();
    svg.remove();
    const scale = 400 / Math.max(bounds.width,bounds.height);
    const centerX = bounds.x + bounds.width/2, centerY = bounds.y + bounds.height/2;
    const path = new Path2D();
    path.addPath(new Path2D(outline),new DOMMatrix([scale,0,0,scale,300-scale*centerX,300-scale*centerY]));
    ctx.fillStyle=svg.querySelector("rect").getAttribute("fill");
    ctx.fillRect(0,0,600,600);
    ctx.fillStyle=shape.getAttribute("fill");
    ctx.fill(path);
    return path;
}

export function shuffledPrints(previous) {
    const bag = [...prints];
    for(let i=bag.length-1;i>0;i--) {
        const j=Math.floor(Math.random()*(i+1));
        [bag[i],bag[j]]=[bag[j],bag[i]];
    }
    if(bag.at(-1)===previous) [bag[0],bag[bag.length-1]]=[bag[bag.length-1],bag[0]];
    return bag;
}

