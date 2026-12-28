import globals from "globals";
export default [
  {
    files: ["**/*.js"],
    languageOptions: { globals: globals.node },
    rules: {
      "no-undef": "error",
      "no-dupe-keys": "error",
      "no-unreachable": "error",
      "no-redeclare": "error",
    },
  },
];
