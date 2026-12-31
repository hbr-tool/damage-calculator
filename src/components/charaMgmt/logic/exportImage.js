// 表の全員分を画像にする。画面の表は、見えている行と列しか描かれないので、列の定義をもとに Canvas に描く。
// 見た目は charaMgmt.css に合わせる（セルの色は、同じクラスを付けた要素から読む）
const SCALE = 2;
const ROW_HEIGHT = 20;
const GROUP_HEIGHT = 16;
const CELL_FONT_SIZE = 13;
const HEADER_FONT_SIZE = 12;
const HEADER_COLOR = "#afff60";
const HEADER_BORDER = "#149f14";
const CELL_BORDER = "#ccc";

const loadImage = (src) => new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error(`画像の読み込みに失敗しました: ${src}`));
    image.src = src;
});

// セルのクラスから背景色を求める
const createColorReader = (grid) => {
    const probe = document.createElement("div");
    probe.hidden = true;
    grid.append(probe);
    const colors = new Map();
    return {
        read: (className) => {
            if (!colors.has(className)) {
                probe.className = className;
                colors.set(className, getComputedStyle(probe).backgroundColor);
            }
            return colors.get(className);
        },
        close: () => probe.remove(),
    };
};

// 縦書き。長音は縦にし、小さい文字は右上に寄せる
const drawVerticalLines = (ctx, lines, centerX, centerY) => {
    const size = HEADER_FONT_SIZE;
    lines.forEach((line, i) => {
        // 1 行目を右に置く
        const x = centerX + ((lines.length - 1) / 2 - i) * size;
        [...line].forEach((char, j) => {
            const y = centerY + (j - (line.length - 1) / 2) * size;
            const isSmall = /[ぁぃぅぇぉっゃゅょァィゥェォッャュョ]/.test(char);
            ctx.save();
            ctx.translate(x + (isSmall ? size * 0.1 : 0), y - (isSmall ? size * 0.1 : 0));
            if (char === "ー") {
                // 回したあとに左右を反転すると、縦書きの長音の形になる
                ctx.rotate(Math.PI / 2);
                ctx.scale(1, -1);
            }
            ctx.fillText(char, 0, 0);
            ctx.restore();
        });
    });
};

export async function createTableImage({ columns, headerHeight, width }, rows, grid) {
    const images = new Map(await Promise.all(columns
        .filter(({ heading }) => heading.image)
        .map(async ({ heading }) => [heading.image, await loadImage(heading.image)])));
    await document.fonts?.ready;

    // 右端と下端の線の分を足す
    const height = headerHeight + rows.length * ROW_HEIGHT;
    const canvas = document.createElement("canvas");
    canvas.width = (width + 1) * SCALE;
    canvas.height = (height + 1) * SCALE;
    const ctx = canvas.getContext("2d");
    ctx.scale(SCALE, SCALE);
    ctx.textBaseline = "middle";
    const { fontFamily } = getComputedStyle(grid);

    const fill = (color, x, y, w, h) => {
        ctx.fillStyle = color;
        ctx.fillRect(x, y, w, h);
    };
    // 二重線（3px のうち、両端の 1px ずつ）
    const drawDoubleRight = (right, y, h) => {
        fill("#000", right - 3, y, 1, h);
        fill("#000", right - 1, y, 1, h);
    };
    const drawText = (text, x, y, maxWidth, align = "center") => {
        ctx.textAlign = align;
        ctx.fillText(text, x, y, maxWidth);
    };

    fill("#fff", 0, 0, width + 1, height + 1);

    let left = 0;
    const positions = columns.map((column) => {
        const x = left;
        left += column.basis;
        return x;
    });

    // 見出し
    ctx.font = `${HEADER_FONT_SIZE}px ${fontFamily}`;
    fill(HEADER_COLOR, 0, 0, width, headerHeight);
    fill(HEADER_BORDER, 0, 0, width, 1);
    columns.forEach(({ heading: { lines = [], group, image, imageSize = Infinity }, basis, headerClassName }, i) => {
        const x = positions[i];
        const top = group ? GROUP_HEIGHT : 0;
        const hasLine = headerClassName === "mgmt-line";
        const centerX = x + (basis - (hasLine ? 3 : 0)) / 2 + 0.5;
        const centerY = top + (headerHeight - top) / 2 + 0.5;
        // 2 段の見出しの上の段は、グループの先頭だけに線を引く
        const lineTop = group?.index > 0 ? top : 0;
        fill(HEADER_BORDER, x, lineTop, 1, headerHeight - lineTop);
        if (group) {
            fill(HEADER_BORDER, x, GROUP_HEIGHT, basis, 1);
        }
        if (hasLine) {
            drawDoubleRight(x + basis, 0, headerHeight);
        }
        ctx.fillStyle = "#000";
        if (group?.index === 0) {
            drawText(group.label, x + (basis * group.count) / 2, GROUP_HEIGHT / 2 + 1, basis * group.count - 2);
        }
        ctx.textAlign = "center";
        if (image) {
            const source = images.get(image);
            const ratio = Math.min(Math.min(basis - 2, imageSize) / source.width,
                Math.min(headerHeight - top - 2, imageSize) / source.height);
            const [w, h] = [source.width * ratio, source.height * ratio];
            ctx.drawImage(source, centerX - w / 2, centerY - h / 2, w, h);
        } else if (group) {
            drawVerticalLines(ctx, lines, centerX, centerY);
        } else {
            lines.forEach((line, j) =>
                drawText(line, centerX, centerY + (j - (lines.length - 1) / 2) * 15, basis - 4));
        }
    });

    // 行
    ctx.font = `${CELL_FONT_SIZE}px ${fontFamily}`;
    const colorReader = createColorReader(grid);
    rows.forEach((rowData, rowIndex) => {
        const y = headerHeight + rowIndex * ROW_HEIGHT;
        const isTroopsEnd = rows[rowIndex + 1]?.troops !== rowData.troops;
        columns.forEach((column, i) => {
            const { basis } = column;
            const x = positions[i];
            const className = column.cellClassName({ rowData, rowIndex });
            const hasLine = className.includes("mgmt-line");
            fill(colorReader.read(className), x, y, basis, ROW_HEIGHT);
            fill(CELL_BORDER, x, y, basis, 1);
            fill(CELL_BORDER, x, y, 1, ROW_HEIGHT);
            if (hasLine) {
                drawDoubleRight(x + basis, y, ROW_HEIGHT);
            }
            ctx.fillStyle = "#000";
            const centerY = y + (ROW_HEIGHT - (isTroopsEnd ? 3 : 0)) / 2 + 1;
            if (className.includes("mgmt-name")) {
                drawText(column.getText(rowData), x + 7, centerY, basis - 9, "left");
            } else {
                drawText(column.getText(rowData), x + (basis - (hasLine ? 3 : 0)) / 2 + 0.5, centerY, basis - 4);
            }
        });
        fill(CELL_BORDER, width, y, 1, ROW_HEIGHT);
        if (isTroopsEnd) {
            fill("#000", 0, y + ROW_HEIGHT - 3, width, 1);
            fill("#000", 0, y + ROW_HEIGHT - 1, width, 1);
        }
    });
    colorReader.close();

    return new Promise((resolve, reject) => {
        canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("画像を作れませんでした"))), "image/png");
    });
}
