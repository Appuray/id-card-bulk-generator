export type ZoneType = 'text' | 'image';

export interface Zone {
  id: string;
  name: string;
  type: ZoneType;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize?: number;
  fontWeight?: string;
  fontFamily?: string;
  align?: 'left' | 'center' | 'right';
  color?: string;
  italic?: boolean;
}

export interface CardTemplate {
  frontImage: string | null;
  backImage: string | null;
  widthMm: number;
  heightMm: number;
  zones: Zone[];
}

export const renderCardToDataURL = async (
  template: CardTemplate,
  rowData: Record<string, string>,
  dpi: 150 | 300 | 600
): Promise<string> => {
  const dpiScale = dpi === 150 ? 0.5 : dpi === 300 ? 1.0 : 2.0;
  const canvasWidth = 638 * dpiScale;
  const canvasHeight = 1016 * dpiScale;

  const canvas = document.createElement('canvas');
  canvas.width = canvasWidth;
  canvas.height = canvasHeight;
  const ctx = canvas.getContext('2d');

  if (!ctx) {
    throw new Error('Could not get 2d context');
  }

  // Draw background
  if (template.frontImage) {
    const img = new Image();
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = reject;
      img.src = template.frontImage as string;
    });
    ctx.drawImage(img, 0, 0, canvasWidth, canvasHeight);
  } else {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }

  // Draw zones
  for (const zone of template.zones) {
    const x = zone.x * dpiScale;
    const y = zone.y * dpiScale;
    const width = zone.width * dpiScale;
    const height = zone.height * dpiScale;

    if (zone.type === 'text') {
      const text = rowData[zone.name] || '';
      const fontSize = (zone.fontSize || 16) * dpiScale;
      const fontStyle = zone.italic ? 'italic' : 'normal';
      const fontWeight = zone.fontWeight || 'normal';
      const fontFamily = zone.fontFamily || 'sans-serif';
      
      ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`;
      ctx.fillStyle = zone.color || '#000000';
      ctx.textAlign = (zone.align as CanvasTextAlign) || 'left';
      ctx.textBaseline = 'top';

      let textX = x;
      if (zone.align === 'center') {
        textX = x + width / 2;
      } else if (zone.align === 'right') {
        textX = x + width;
      }

      ctx.fillText(text, textX, y);
    } else if (zone.type === 'image') {
      const imgData = rowData[zone.name];
      if (imgData) {
        const img = new Image();
        try {
          await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = imgData;
          });
          
          // Center-crop (object-fit: cover behavior)
          const imgAspect = img.width / img.height;
          const zoneAspect = width / height;
          let drawWidth, drawHeight, drawX, drawY;

          if (imgAspect > zoneAspect) {
             drawHeight = height;
             drawWidth = img.width * (height / img.height);
             drawX = x - (drawWidth - width) / 2;
             drawY = y;
          } else {
             drawWidth = width;
             drawHeight = img.height * (width / img.width);
             drawX = x;
             drawY = y - (drawHeight - height) / 2;
          }

          ctx.save();
          ctx.beginPath();
          ctx.rect(x, y, width, height);
          ctx.clip();
          ctx.drawImage(img, drawX, drawY, drawWidth, drawHeight);
          ctx.restore();
        } catch (e) {
          console.error(`Failed to load image for zone ${zone.name}`, e);
        }
      }
    }
  }

  // Format
  return canvas.toDataURL('image/png');
};

export const sanitizeFilename = (pattern: string, rowData: Record<string, string>): string => {
  let result = pattern;
  // Replace tokens like {Name} or {Mobile}
  const tokenRegex = /{([^}]+)}/g;
  let match;
  while ((match = tokenRegex.exec(pattern)) !== null) {
    const key = match[1];
    const val = rowData[key] || '';
    result = result.replace(match[0], val);
  }
  // Remove invalid filename characters
  return result.replace(/[^a-zA-Z0-9-_ \.]/g, '').trim() || 'card';
};

export const fuzzyMatchPhoto = (filename: string, name: string): boolean => {
  if (!filename || !name) return false;
  
  const cleanFilename = filename.toLowerCase().replace(/[^a-z0-9]/g, '');
  const cleanName = name.toLowerCase().replace(/[^a-z0-9]/g, '');

  if (cleanFilename.includes(cleanName) || cleanName.includes(cleanFilename)) {
    return true;
  }
  
  const nameTokens = name.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  if (nameTokens.length > 0 && nameTokens.some(token => cleanFilename.includes(token))) {
     return true;
  }

  return false;
};
