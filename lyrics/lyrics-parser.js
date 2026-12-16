export function cleanTitle(title) {
    return title
        .replace(/\s*[\(\[]\s*from\b[^\)\]]*[\)\]]/ig, '')
        .replace(/\s+-\s+from\b.*$/i, '')
        .trim();
}

export function parseLrc(text) {
    const out = [];

    for (const raw of text.split('\n')) {
        const stamps = [...raw.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];

        if (!stamps.length)
            continue;

        const line = raw.replace(/\[[^\]]*\]/g, '').trim();

        for (const match of stamps) {
            out.push({
                t: parseInt(match[1], 10) * 60 +
                    parseFloat(match[2]),
                text: line,
            });
        }
    }

    out.sort((a, b) => a.t - b.t);
    return out;
}

export function parseLrcOffset(text) {
    const match = text.match(/\[offset:\s*(-?\d+)\s*\]/i);
    return match ? parseInt(match[1], 10) / 1000 : 0;
}

export function titleVariants(title) {
    const base = cleanTitle(title);
    const out = [base];

    const short = base
        .replace(
            /\s*[-\u2013\u2014]\s*(female|male|reprise|remix|remaster\w*|version|from\b).*$/i,
            ''
        )
        .replace(/\s*[\(\[][^\)\]]*[\)\]]\s*$/, '')
        .trim();

    if (short && short !== base)
        out.push(short);

    return out;
}
