import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
  {
    // Código copiado de registry (shadcn/ui, base-ui) — o AGENTS.md proíbe
    // editar `src/components/ui/`. As regras abaixo são do React Compiler e
    // acusam padrões do código original, não deste projeto.
    files: [
      "src/components/ui/**",
      "src/lib/compose-refs.ts",
      "src/components/visually-hidden-input.tsx",
    ],
    rules: {
      "react-hooks/preserve-manual-memoization": "off",
      "react-hooks/immutability": "off",
      "react-hooks/purity": "off",
      "react-hooks/refs": "off",
      "react-hooks/use-memo": "off",
      "jsx-a11y/role-supports-aria-props": "off",
      "@next/next/no-img-element": "off",
      "@typescript-eslint/no-unused-vars": "off",
    },
  },
  {
    // `exhaustive-deps` desligado só nos arquivos de registry que já carregam
    // useCallback/useMemo com dependências intencionalmente parciais. Fica num
    // bloco à parte para não invalidar os `eslint-disable` legítimos do
    // date-picker (componente nosso, que vive em ui/ por convenção do shadcn).
    files: [
      "src/components/ui/editable.tsx",
      "src/components/ui/mask-input.tsx",
      "src/components/ui/qr-code.tsx",
      "src/lib/compose-refs.ts",
    ],
    rules: {
      "react-hooks/exhaustive-deps": "off",
    },
  },
  {
    // Fixtures do Playwright não são componentes React: o `use()` do test
    // runner não é o hook do React.
    files: ["e2e/**"],
    rules: {
      "react-hooks/rules-of-hooks": "off",
    },
  },
]);

export default eslintConfig;
