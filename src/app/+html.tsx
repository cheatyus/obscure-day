import { ScrollViewStyleReset, useServerDocumentContext } from 'expo-router/html';
import type { PropsWithChildren } from 'react';

const BASE_PATH = (process.env.EXPO_PUBLIC_BASE_URL || '').replace(/\/+$/, '');

export default function Root({ children }: PropsWithChildren) {
  const { bodyAttributes, bodyNodes, htmlAttributes, headNodes } = useServerDocumentContext();

  return (
    <html {...htmlAttributes} lang="pt-BR">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
        />
        <title>Obscure Day</title>

        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Obscure Day" />
        <meta name="theme-color" content="#F7F8FA" media="(prefers-color-scheme: light)" />
        <meta name="theme-color" content="#09090B" media="(prefers-color-scheme: dark)" />
        <meta name="color-scheme" content="dark light" />

        <link rel="apple-touch-icon" href={`${BASE_PATH}/apple-touch-icon.png`} />
        <link rel="manifest" href={`${BASE_PATH}/manifest.json`} />

        <ScrollViewStyleReset />
        <style dangerouslySetInnerHTML={{ __html: mobileNativeStyleReset }} />
        {headNodes}
      </head>
      <body {...bodyAttributes}>
        {children}
        {bodyNodes}
      </body>
    </html>
  );
}

const mobileNativeStyleReset = `
  html, body, #root {
    height: 100dvh;
    overscroll-behavior: none;
    -webkit-tap-highlight-color: transparent;
    -webkit-text-size-adjust: 100%;
    background-color: #09090B;
  }

  @media (prefers-color-scheme: light) {
    html, body, #root {
      background-color: #F7F8FA;
    }
  }

  /* Evita zoom automatico no Safari iOS ao focar inputs sem bloquear pinch-to-zoom */
  @media (pointer: coarse) {
    input, textarea, select {
      font-size: 16px !important;
    }
  }

  button, a, [role="button"] {
    touch-action: manipulation;
  }

  button, [role="button"] {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }
`;
