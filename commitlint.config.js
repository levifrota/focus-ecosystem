export default {
  extends: ['@commitlint/config-conventional'],
  // semantic-release writes the changelog into the commit body, with lines longer than the limit.
  ignores: [(message) => /^chore\(release\): /.test(message)],
};
