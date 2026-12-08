// ============================================================================
// [MÔN 1: FRONT-END IN4529 Chương 3] farmCanvasEngine.js — Bản Đồ Nông Trại Stardew 2.5D
// ============================================================================
import { CROPS, heroSpritePath } from '../data/gameCatalog';

export const MAP_COLS = 25;              // Lưới ngang 25 ô (tỉ lệ 25:14 khớp 100% ảnh 1376x768!)
export const MAP_ROWS = 14;              // Lưới dọc 14 ô
export const TILE_SIZE = 55;             // Mỗi ô 55px -> Thế giới chuẩn 1375x770px
export const WORLD_W = MAP_COLS * TILE_SIZE;
export const WORLD_H = MAP_ROWS * TILE_SIZE;

// Tọa độ 16 ô đất trồng trọt (lưới 4x4 nằm gọn trong sân đất vàng có hàng rào gỗ!)
export const PLOT_ORIGIN_X = 10;         // Cột 10..13 (40%..56% chiều ngang)
export const PLOT_ORIGIN_Y = 6;          // Hàng 6..9 (42.8%..71.4% chiều dọc)

/** Tính tâm (x, y theo đơn vị ô) của 1 trong 16 ô đất 4x4 */
export function plotIndexToCenter(plotIndex) {
  return {
    x: PLOT_ORIGIN_X + (plotIndex % 4) + 0.5,
    y: PLOT_ORIGIN_Y + Math.floor(plotIndex / 4) + 0.5,
  };
}

// 4 Điểm tương tác lớn: phải đứng SÁT cửa Nhà / Rương gỗ / quầy Shop / cổng Hang mới hiện [E] (không cấn vườn 4x4!)
export const INTERACT_ZONES = [
  { id: 'shop',  label: '[E] CHỢ QUÊ (SHOP)',     x: 4.2,   y: 4.2,  r: 1.25 },
  { id: 'house', label: '[E] NHÀ CHÍNH (SỔ TỪ)',  x: 12.5,  y: 4.35, r: 1.05 },
  { id: 'chest', label: '[E] RƯƠNG ĐỒ',           x: 15.25, y: 4.35, r: 1.05 },
  { id: 'cave',  label: '[E] CỔNG HANG (10 MÀN)', x: 21.4,  y: 4.3,  r: 1.25 },
];

const FARM_MAP_BG = '/assets/FarmClean/farm_world_stardew.png';

const imgCache = new Map();
function getImg(src) {
  if (!src) return null;
  if (!imgCache.has(src)) {
    const im = new Image();
    im.src = src;
    imgCache.set(src, im);
  }
  const im = imgCache.get(src);
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/** Tính toán phép biến đổi Camera phủ kín 100% màn hình (Cover Mode — TUYỆT ĐỐI KHÔNG VIỀN ĐEN!) */
export function getFarmCamera(width, height, player) {
  const scale = Math.max(width / WORLD_W, height / WORLD_H);
  const viewW = width / scale;
  const viewH = height / scale;
  const camX = Math.max(0, Math.min(WORLD_W - viewW, player.x * TILE_SIZE - viewW / 2));
  const camY = Math.max(0, Math.min(WORLD_H - viewH, player.y * TILE_SIZE - viewH / 2));
  return { scale, camX, camY };
}

/** Chuyển tọa độ click/tap trên Canvas sang tọa độ ô (col, row) trong thế giới Nông Trại */
export function screenToFarmWorld(clientX, clientY, canvas, player) {
  const rect = canvas.getBoundingClientRect();
  const sx = (clientX - rect.left) * (canvas.width / rect.width);
  const sy = (clientY - rect.top) * (canvas.height / rect.height);
  const { scale, camX, camY } = getFarmCamera(canvas.width, canvas.height, player);
  const wx = (sx / scale + camX) / TILE_SIZE;
  const wy = (sy / scale + camY) / TILE_SIZE;
  return { wx, wy, col: Math.floor(wx), row: Math.floor(wy) };
}

/** Kiểm tra điểm (nx, ny) có bị chặn bởi Ao nước hoặc Vách đá trên bản đồ không */
export function isFarmBlocked(nx, ny) {
  // Ao nước góc phải dưới (nhưng cho phép đứng lên cầu tàu gỗ ở cột 20.6..22.1, hàng 8.9..10.8!)
  const onDock = nx >= 20.6 && nx <= 22.1 && ny >= 8.8 && ny <= 10.7;
  const inPond = nx >= 18.0 && nx <= 23.8 && ny >= 9.2 && ny <= 13.5;
  if (inPond && !onDock) return true;
  // Mái nhà & vách đá hang phía trên cùng
  if (ny < 3.85) return true;
  return false;
}

/**
 * Vẽ 1 frame hoàn chỉnh của Nông Trại Stardew Valley 2.5D lên Canvas 60fps.
 */
export function renderFarmCanvas(ctx, width, height, state, timeMs) {
  ctx.imageSmoothingEnabled = false; // Tuyệt đối giữ nét Pixel Art!

  const { player, plots, role, nearZone } = state;
  const { scale, camX, camY } = getFarmCamera(width, height, player);

  ctx.clearRect(0, 0, width, height);
  ctx.save();
  ctx.scale(scale, scale);
  ctx.translate(-camX, -camY);

  // 1. LỚP BẢN ĐỒ STARDEW VALLEY THỐNG NHẤT (1376x768 phủ kín 100% khung hình!)
  const bg = getImg(FARM_MAP_BG);
  if (bg) {
    ctx.drawImage(bg, 0, 0, WORLD_W, WORLD_H);
  } else {
    ctx.fillStyle = '#58a846';
    ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  }

  // Biển chỉ dẫn gỗ pixel gọn gàng phía trên 3 điểm tương tác lớn
  drawPixelSign(ctx, 4.2 * TILE_SIZE, 0.55 * TILE_SIZE, 'SHOP');
  drawPixelSign(ctx, 12.6 * TILE_SIZE, 0.55 * TILE_SIZE, 'NHA CHINH');
  drawPixelSign(ctx, 21.4 * TILE_SIZE, 1.45 * TILE_SIZE, 'HANG 10 MAN');

  // 2. VẼ 16 Ô ĐẤT CANH TÁC (4x4) NGAY GIỮA SÂN ĐẤT VÀNG CÓ HÀNG RÀO GỖ
  for (let i = 0; i < 16; i++) {
    const col = PLOT_ORIGIN_X + (i % 4);
    const row = PLOT_ORIGIN_Y + Math.floor(i / 4);
    const px = col * TILE_SIZE;
    const py = row * TILE_SIZE;
    const pl = plots?.[i] || { state: 'Empty' };

    // Vẽ ô đất theo phong cách luống đất Stardew Valley mềm hòa với nền đất vàng
    if (pl.state === 'Empty') {
      ctx.fillStyle = 'rgba(138, 86, 38, 0.24)';
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      ctx.strokeStyle = 'rgba(110, 62, 24, 0.65)';
      ctx.lineWidth = 2;
      ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    } else {
      // Đất đã cuốc (nâu ấm) hoặc đã tưới nước (nâu sẫm ẩm mượt)
      ctx.fillStyle = pl.isWatered ? '#5c361b' : '#965c2e';
      ctx.fillRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
      // 3 đường rãnh luống đất pixel ngang
      ctx.fillStyle = pl.isWatered ? '#442612' : '#7a4720';
      ctx.fillRect(px + 8, py + 14, TILE_SIZE - 16, 3);
      ctx.fillRect(px + 8, py + 26, TILE_SIZE - 16, 3);
      ctx.fillRect(px + 8, py + 38, TILE_SIZE - 16, 3);

      ctx.strokeStyle = pl.state === 'Harvestable' ? '#ffe066' : (pl.state === 'Pest' ? '#ef4444' : '#4a2912');
      ctx.lineWidth = pl.state === 'Harvestable' || pl.state === 'Pest' ? 3 : 2;
      ctx.strokeRect(px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8);
    }

    // Hiển thị cây trồng theo từng giai đoạn THẬT (Hạt -> Mầm -> Cây đang lớn -> Quả chín!)
    if (pl.cropKey && pl.state !== 'Empty' && pl.state !== 'Tilled') {
      const spec = CROPS.find(x => x.key === pl.cropKey);
      if (pl.state === 'Harvestable') {
        // Cây đã chín -> hiện Quả chín nảy nhịp sáng vàng!
        const icon = getImg(spec?.icon);
        const bounce = Math.sin(timeMs / 170 + i) * 3.5;
        const scaleSz = 38;
        if (icon) {
          ctx.drawImage(icon, px + (TILE_SIZE - scaleSz) / 2, py + (TILE_SIZE - scaleSz) / 2 + bounce - 3, scaleSz, scaleSz);
        }
      } else {
        // Cây mới gieo hoặc đang lớn -> vẽ đúng khung hình sinh trưởng (hạt -> mầm -> cây nhỏ!)
        const sheet = getImg(spec?.growth);
        if (sheet && spec?.growthFrames) {
          const fw = spec.frameW || 16;
          const fh = spec.frameH || 16;
          let frameIdx = spec.growthFrames[0]; // Frame 0 = Hạt mới gieo dưới đất!
          if (pl.isWatered) {
            const prog = Math.max(0, Math.min(0.99, 1 - (pl.remainingSeconds || 0) / Math.max(1, spec.growSec)));
            const stageIdx = Math.min(spec.growthFrames.length - 2, 1 + Math.floor(prog * (spec.growthFrames.length - 2)));
            frameIdx = spec.growthFrames[stageIdx];
          }
          const drawW = 34;
          const drawH = fh === 32 ? 46 : 34;
          const drawY = fh === 32 ? (py + TILE_SIZE - drawH - 12) : (py + (TILE_SIZE - drawH) / 2 - 4);
          ctx.drawImage(sheet, frameIdx * fw, 0, fw, fh, px + (TILE_SIZE - drawW) / 2, drawY, drawW, drawH);
        } else {
          const icon = getImg(spec?.seedIcon || spec?.icon);
          if (icon) ctx.drawImage(icon, px + 13, py + 9, 28, 28);
        }
      }

      // Chưa tưới nước -> Hiện nhãn xanh dương nhắc TƯỚI [2] (CHƯA chạy thời gian!)
      if (pl.state === 'Growing' && !pl.isWatered) {
        ctx.fillStyle = 'rgba(24, 96, 178, 0.92)';
        ctx.fillRect(px + 5, py + TILE_SIZE - 16, TILE_SIZE - 10, 12);
        ctx.fillStyle = '#e0f2fe';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TUOI [2]', px + TILE_SIZE / 2, py + TILE_SIZE - 7);
      }

      // Đã tưới nước -> Hiện nhãn đếm ngược thời gian mọc cây!
      if (pl.state === 'Growing' && pl.isWatered && pl.remainingSeconds > 0) {
        ctx.fillStyle = 'rgba(32, 18, 8, 0.85)';
        ctx.fillRect(px + 7, py + TILE_SIZE - 16, TILE_SIZE - 14, 12);
        ctx.fillStyle = '#fff3cf';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${pl.remainingSeconds}s`, px + TILE_SIZE / 2, py + TILE_SIZE - 7);
      }

      // Cảnh báo SÂU BỆNH nhấp nháy nổi bật!
      if (pl.state === 'Pest') {
        const pulse = Math.sin(timeMs / 140) > 0;
        ctx.fillStyle = pulse ? '#d63031' : '#991b1b';
        ctx.fillRect(px + 5, py + 3, TILE_SIZE - 10, 14);
        ctx.strokeStyle = '#ffe066';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(px + 5, py + 3, TILE_SIZE - 10, 14);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('SAU! [E]', px + TILE_SIZE / 2, py + 13);
      }
    }
  }

  // Ô vuông đỏ pixel nhắm ngay trước mặt nhân vật (chuẩn Stardew Valley!)
  const aim = getAimTile(player);
  if (tileToPlotIndex(aim.col, aim.row) >= 0) {
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 3;
    ctx.strokeRect(aim.col * TILE_SIZE + 2, aim.row * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
  }

  // 3. NHÂN VẬT HERO (bóng đổ mềm dưới chân + nhún bước đi + hướng 8 chiều sắc nét!)
  const hx = player.x * TILE_SIZE;
  const hy = player.y * TILE_SIZE;
  const stepBob = player.moving ? Math.abs(Math.sin(timeMs / 95)) * 4 : 0;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(hx, hy + 18, 17, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const sp = getImg(heroSpritePath(role, player.facing));
  if (sp) {
    ctx.drawImage(sp, hx - 32, hy - 44 - stepBob, 64, 64);
  }

  // 4. BẢNG GỢI Ý [E] PIXEL NỔI NGAY TRÊN ĐẦU HERO KHI ĐẾN GẦN SHOP / NHÀ / HANG
  if (nearZone) {
    const py = hy - 58;
    ctx.fillStyle = '#f6dfba';
    ctx.fillRect(hx - 78, py - 14, 156, 23);
    ctx.strokeStyle = '#4b2d18';
    ctx.lineWidth = 2.5;
    ctx.strokeRect(hx - 78, py - 14, 156, 23);
    ctx.fillStyle = '#381e0e';
    ctx.font = 'bold 11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(nearZone.label, hx, py + 1);
  }

  ctx.restore();
}

function drawPixelSign(ctx, cx, cy, text) {
  ctx.fillStyle = '#f6dfba';
  ctx.fillRect(cx - 48, cy - 10, 96, 20);
  ctx.strokeStyle = '#4b2d18';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(cx - 48, cy - 10, 96, 20);
  ctx.fillStyle = '#381e0e';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, cy + 4);
}

/** Tính ô đất phía trước mặt nhân vật dựa theo hướng nhìn hiện tại */
export function getAimTile(player) {
  let dc = 0, dr = 0;
  if (player.facing.includes('north')) dr = -1;
  if (player.facing.includes('south')) dr = 1;
  if (player.facing.includes('west'))  dc = -1;
  if (player.facing.includes('east'))  dc = 1;
  return {
    col: Math.max(0, Math.min(MAP_COLS - 1, Math.floor(player.x) + dc)),
    row: Math.max(0, Math.min(MAP_ROWS - 1, Math.floor(player.y) + dr)),
  };
}

/** Chuyển tọa độ ô (col, row) sang chỉ số ô đất 0..15 (-1 nếu nằm ngoài vườn 4x4) */
export function tileToPlotIndex(col, row) {
  const dc = col - PLOT_ORIGIN_X;
  const dr = row - PLOT_ORIGIN_Y;
  if (dc >= 0 && dc < 4 && dr >= 0 && dr < 4) return dr * 4 + dc;
  return -1;
}
