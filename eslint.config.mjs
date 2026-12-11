// Base ESLint configuration for TongdonTV workspace packages.
// Enforces DR-006 clean-room isolation from design-evidence/.
export default [
  {
    ignores: [
      "**/node_modules/**",
      "**/dist/**",
      "**/.next/**",
      "**/coverage/**",
      "design-evidence/**",
    ],
  },
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["*design-evidence*"],
              message: "DR-006: Never import from design-evidence/ into implementation packages.",
            },
          ],
        },
      ],
    },
  },
];
