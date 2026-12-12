import tseslint from "typescript-eslint";

export default [
  {
    ignores: ["**/node_modules/**", "**/test-results/**", "**/playwright-report/**"],
  },
  ...tseslint.configs.recommended,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["*design-evidence*"],
              message: "DR-006: Never import from reference design archive into E2E suites.",
            },
          ],
        },
      ],
    },
  },
];
