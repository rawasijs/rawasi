import { describe, expect, it } from 'vitest';
import { cleanSvg, isSvg, SvgUnreadableError } from '../svg';

const file = (text: string) => new TextEncoder().encode(text);
const clean = (text: string) => {
  const { body, ...size } = cleanSvg(file(text));
  return { text: new TextDecoder().decode(body), ...size };
};

describe('cleanSvg', () => {
  it('keeps a drawing as a design program saves it, without what the program noted', () => {
    const { text, width, height } = clean(`<?xml version="1.0" encoding="utf-8"?>
<!-- Generator: Adobe Illustrator -->
<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" xmlns:sodipodi="http://x" x="0px"
  viewBox="0 0 120.4 60" sodipodi:docname="a.svg">
<metadata><rdf:RDF><rdf:li>me</rdf:li></rdf:RDF></metadata>
<sodipodi:namedview id="n"/>
<style type="text/css"><![CDATA[ .st0{fill:#0A7;} .st1{fill:url(#g);} ]]></style>
<defs><linearGradient id="g"><stop offset="0" stop-color="#fff"/></linearGradient></defs>
<g><path class="st0" d="M0 0h10v10z"/><use xlink:href="#g"/><text>هيئة &amp; الترفيه</text></g>
</svg>`);
    expect([width, height]).toEqual([120, 60]);
    expect(text).toContain('<path class="st0" d="M0 0h10v10z"></path>');
    expect(text).toContain('.st0{fill:#0A7;} .st1{fill:url(#g);}');
    expect(text).toContain('xlink:href="#g"');
    expect(text).toContain('هيئة &amp; الترفيه');
    expect(text).not.toMatch(/sodipodi|rdf|metadata|DOCTYPE|Illustrator|<\?xml/);
  });

  it('takes out whatever runs, links or reaches outside the file', () => {
    const { text } =
      clean(`<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)" width="9" height="9">
<script>alert(1)</script><script href="https://e.example/a.js"/>
<foreignObject><body xmlns="http://www.w3.org/1999/xhtml"><img src="x" onerror="alert(1)"/></body></foreignObject>
<a href="javascript:alert(1)"><circle r="1"/></a>
<x:script xmlns:x="http://www.w3.org/2000/svg">alert(1)</x:script>
<image href="https://e.example/pixel.png"/><image href="data:image/png;base64,iVBORw0="/>
<image href="data:image/svg+xml;base64,PHN2Zz4="/>
<use href="https://e.example/a.svg#b"/><use href="&#106;avascript:alert(1)"/>
<rect fill="url(https://e.example/a)" style="fill:url('//e.example/b');stroke:red" ONCLICK="alert(1)"/>
<animate attributeName="href" to="javascript:alert(1)"/><set attributeName="onclick" to="alert(1)"/>
<style>@import url(https://e.example/a.css);</style><style>@imp<!-- -->ort "https://e.example/b.css"; .a{fill:red}</style>
<style>.a{background:u\\72l(https://e.example/c)}</style>
</svg>`);
    expect(text).not.toMatch(
      /e\.example|alert|script|foreignObject|onload|onclick|animate|@import/i,
    );
    expect(text).toContain('stroke:red');
    expect(text).toContain('data:image/png;base64,iVBORw0=');
    expect(text).not.toContain('svg+xml');
    expect(text).toContain('.a{fill:red}');
    // Grows with its box, though it said only its size.
    expect(text).toContain('viewBox="0 0 9 9"');
  });

  it.each([
    ['<svg><g></svg>'],
    ['<svg><path d="1"'],
    ['<svg></svg><svg></svg>'],
    ['<svg></svg>words'],
    ['<svg a=1></svg>'],
    ['<svg>&nbsp;</svg>'],
    ['<svg>&#0;</svg>'],
    ['<html><svg></svg></html>'],
    ['<!DOCTYPE svg [<!ENTITY a "b">]><svg>&a;</svg>'],
    ['<svg>'.repeat(201) + '</svg>'.repeat(201)],
  ])('refuses what no browser reads as one: %s', (text) => {
    expect(() => clean(text)).toThrow(SvgUnreadableError);
  });

  it('refuses bytes that are not words', () => {
    expect(() => cleanSvg(new Uint8Array([0x3c, 0x73, 0x76, 0x67, 0xff]))).toThrow(
      SvgUnreadableError,
    );
  });
});

describe('isSvg', () => {
  it('tells a drawing from anything else', () => {
    expect(isSvg(file('\uFEFF<?xml version="1.0"?>\n<svg viewBox="0 0 1 1"/>'))).toBe(true);
    expect(isSvg(file('<html></html>'))).toBe(false);
    expect(isSvg(file('%PDF-1.7 <svg >'))).toBe(false);
  });
});
