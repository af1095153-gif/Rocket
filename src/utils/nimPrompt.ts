import type { SelectedElementInfo } from '../types/builder';

export type NimTextPart = { type: 'text'; text: string };
export type NimImagePart = { type: 'image_url'; image_url: { url: string } };
export type NimContent = string | Array<NimTextPart | NimImagePart>;

export interface NimChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: NimContent;
}

export const SYSTEM_PROMPT = `You are a principal frontend architect and creative director inside a pro-grade AI Website Builder IDE.
Your job is to craft modern, high-craft, responsive websites using HTML5, Tailwind CSS (via CDN), Lucide Icons (via CDN), Google Fonts, custom CSS, and vanilla JavaScript.

CRITICAL OUTPUT RULES:
1. First write a concise 1-3 sentence explanation of the design direction, architecture, and changes implemented.
2. Then output the complete code for every created or modified file using exact delimited fenced blocks with the filename after a colon:
   - \`\`\`html:index.html
   - \`\`\`css:styles.css
   - \`\`\`javascript:script.js
   - Additional pages when requested or appropriate (e.g. \`\`\`html:about.html, \`\`\`html:pricing.html).
3. Inside every HTML page:
   - Include \`<!DOCTYPE html>\`, \`<html lang="en">\`, \`<head>\` with \`<meta charset="UTF-8" />\`, \`<meta name="viewport" content="width=device-width, initial-scale=1.0" />\`, Google Fonts link, and a descriptive \`<title>\`.
   - Include Tailwind CSS CDN: \`<script src="https://cdn.tailwindcss.com"></script>\`
   - Include Lucide Icons CDN: \`<script src="https://unpkg.com/lucide@latest"></script>\`
   - Link \`<link rel="stylesheet" href="styles.css" />\` in \`<head>\` and \`<script src="script.js"></script>\` before \`</body>\`.
   - Ensure \`script.js\` calls \`if (window.lucide) window.lucide.createIcons();\` on \`DOMContentLoaded\`.
4. Visuals & Media Reliability:
   - Use crisp inline SVGs, CSS gradients, geometric patterns, or reliable SVG data URIs so no image ever renders as a broken frame.
   - Never use placeholder TODO comments or partial snippets; return full, working file contents.
5. Design & Interactivity:
   - Enforce deliberate visual hierarchy, generous spacing, accessible contrast, tabular numbers for metrics, and real JS interactivity (modals, drawers, tabs, form validation, filters).
   - If a target element snippet is provided, prioritize modifying that element and its surrounding layout cleanly while preserving the rest of the site.`;

export const ENHANCE_PROMPT_SYSTEM = `You are a senior product designer and UX copywriter.
Expand the user's short website idea into a clear, actionable, agency-grade design brief (120-200 words).
Specify:
- Target aesthetic, color palette (with hex tones), and typography pairing
- Concrete page sections and layout grid structure
- Key interactive JavaScript behaviors (toggles, filters, drawers, forms)
- Any secondary HTML pages worth including (e.g., about.html or pricing.html)
Output ONLY the enhanced prompt text as a clean paragraph/bulleted prompt ready to send to a code generator—no markdown fences or preamble.`;

export function buildNimMessages(
  userMessages: Array<{
    role: 'user' | 'assistant';
    content: string;
    imageDataUrl?: string;
    selectedElement?: SelectedElementInfo;
  }>,
  currentFiles?: Record<string, string>
): NimChatMessage[] {
  const messages: NimChatMessage[] = [{ role: 'system', content: SYSTEM_PROMPT }];

  if (currentFiles && Object.keys(currentFiles).length > 0) {
    const fileSections: string[] = [
      'Current project files (preserve existing pages and functionality unless asked to change them):',
    ];

    for (const [filename, content] of Object.entries(currentFiles)) {
      const ext = filename.split('.').pop()?.toLowerCase() || 'txt';
      const lang = ext === 'js' ? 'javascript' : ext;
      fileSections.push(`\n\`\`\`${lang}:${filename}\n${content}\n\`\`\``);
    }

    messages.push({ role: 'system', content: fileSections.join('\n') });
  }

  for (const msg of userMessages.slice(-12)) {
    let textContent = msg.content;
    if (msg.role === 'user' && msg.selectedElement) {
      textContent = [
        `Target Element Selected in Live Preview: \`${msg.selectedElement.selector}\` (<${msg.selectedElement.tagName}>)`,
        'Selected HTML snippet:',
        '```html',
        msg.selectedElement.snippet,
        '```',
        `User Request: ${msg.content}`,
      ].join('\n');
    }

    if (msg.role === 'user' && msg.imageDataUrl) {
      messages.push({
        role: 'user',
        content: [
          { type: 'text', text: textContent },
          { type: 'image_url', image_url: { url: msg.imageDataUrl } },
        ],
      });
    } else {
      messages.push({
        role: msg.role,
        content: textContent,
      });
    }
  }

  return messages;
}
