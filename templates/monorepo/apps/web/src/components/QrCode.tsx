import { useEffect, useState } from 'react';
import QRCode from 'qrcode';

/** What a phone's camera reads (an invoice's payload, a page's address), drawn as an SVG. */
export function QrCode({
  value,
  label,
  size = 132,
}: {
  value: string;
  label: string;
  size?: number;
}) {
  const [svg, setSvg] = useState<string | null>(null);
  useEffect(() => {
    let live = true;
    QRCode.toString(value, { type: 'svg', errorCorrectionLevel: 'M', margin: 0 })
      .then((s) => live && setSvg(s))
      .catch(() => live && setSvg(null));
    return () => {
      live = false;
    };
  }, [value]);
  return (
    <div
      role="img"
      aria-label={label}
      style={{ width: size, height: size }}
      className="shrink-0 [&>svg]:size-full"
      // The SVG is the library's own drawing of the payload: no text of ours inside it.
      dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
    />
  );
}
