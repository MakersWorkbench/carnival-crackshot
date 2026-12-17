// Credits page for the game menu. To add a supporter, add a line to SUPPORTERS:
// [name shown, YouTube handle without the @] — leave the handle out for a name with no channel link.
export const SUPPORTERS = [
    ["WillMakesTV", "WillMakesTV"],
    ["Oscar Galvez", "OscarGalvez7"],
    ["Unk World Wide", "EarnAgentically"],
    ["Future_Flynn5", "Future_Flynn5"],
    ["Jacob Holst", "JacobHolst"],
    ["Sloth Tech", "Sloth_Tech"],
    ["Brinehero7", "Brinehero7"],
    ["Snoaper", "Snoaper"],
    ["Leonardo VTDS", "lmv1275"],
    ["gerald mcboing boing", "UncleWorldwyd"],
    ["MaxBladesSon", "MaxBladesSon"],
    ["Muya Vesper"],
    ["Anewoneonyt"],
    ["Morxulu"],
    ["Zeko_official01"],
    ["EatCheese-w8f"],
    ["VI.VI.4527", "VI.VI.4527"],
    ["BubbleBoy"],
    ["NoBubble"],
    ["Nicvandewetering", "Nicvandewetering"]
];

const SECTIONS = [
    ["Made with AI", [
        ["OpenAI ChatGPT Codex Terra 6.1", "Research and planning"],
        ["Astra 6.2 and Astra 6.3", "Modeling, scenery and game mechanics"],
        ["Anthropic Claude Code Opus 5.5", "Modeling, game mechanics, UI, scenery, theming and music generation"]
    ]],
    ["Art and sound", [
        ["Textures", "ArtCraft TextureCraft via Astra 6.3 and Opus 5.5"],
        ["Materials", "ArtCraft MaterialCraft via Astra 6.3 and Opus 5.5"],
        ["Carnival music", "Claude Code Opus 5.5 and ArtCraft LoopCraft"],
        ["Some sound effects", "Astra 6.3 and Opus 5.5"],
        ["Some sound effects and carnival ambiance", "ElevenLabs"],
        ["Visitors and food stand staff", "Adapted from Innerscene’s CC0 character models"],
        ["Park furniture and planting", "Bench, streetlamp, tree and shrub models from the Combat game asset library"],
        ["Ride audio", "Original synthesized effects and carousel waltz"]
    ]]
];

const THANKS = [
    "A special thank you to WillMakesTV, Oscar_Galvez7, Future_Flynn5, and Ovride for encouraging me to return to streaming and inspiring me to build Carnival Crackshot live on stream. Thank you to my nephew Canon for his encouragement, and to all of my channel supporters, chatters, and viewers for their continued support, playtesting, feedback, suggestions, and encouragement throughout development. This game was a major undertaking for me, consuming more than 80 hours of work and several dozen AI usage sessions on nothing more than a $20 ChatGPT subscription and a $20 Claude subscription. Carnival Crackshot is a testament to what can be accomplished with determination, creativity, and an incredibly supportive community. I genuinely couldn't have done it without you all.",
    "Bonus shout-out to Tibo for all those free random usage resets. They were appreciated more than you know!"
];

function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
}
function link(className, href, text) {
    const a = el("a", className, text);
    a.href = href; a.target = "_blank"; a.rel = "noopener";
    return a;
}
function heading(text) { return el("h3", "credits-head", text); }

// Fills the credits panel once; logoUrl is the Makers Workbench logo.
export function buildCredits(root, logoUrl) {
    const top = el("div", "credits-top");
    const madeBy = el("div", "made-by");
    madeBy.append(el("span", "", "Made by"));
    const logo = el("img"); logo.src = logoUrl; logo.alt = "The Makers Workbench"; logo.width = 190; logo.height = 55;
    madeBy.append(logo);
    const links = el("div", "credit-links");
    links.append(
        link("ticket primary", "https://www.youtube.com/@Themakersworkbench?sub_confirmation=1", "Subscribe on YouTube"),
        link("ticket", "https://themakersworkbench.com", "TheMakersWorkbench.com"));
    top.append(madeBy, links);
    root.append(top);

    for (const [title, rows] of SECTIONS) {
        root.append(heading(title));
        const list = el("dl", "credits-list");
        for (const [who, what] of rows) list.append(el("dt", "", who), el("dd", "", what));
        root.append(list);
    }

    root.append(heading("Special thanks"));
    for (const text of THANKS) root.append(el("p", "credits-thanks", text));

    root.append(heading("The Makers Workbench channel supporters"));
    const grid = el("ul", "credits-supporters");
    for (const [name, handle] of SUPPORTERS) {
        const item = el("li");
        if (handle) {
            const a = link("", "https://www.youtube.com/@" + handle, name);
            a.append(el("small", "", "@" + handle));
            item.append(a);
        } else item.textContent = name;
        grid.append(item);
    }
    root.append(grid);
}
