import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/**", "dist/**"] },
  ...tseslint.configs.recommended,
  {
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [{ group: ["*design-evidence*"], message: "DR-006 clean-room rule" }],
        },
      ],
    },
  },
);
