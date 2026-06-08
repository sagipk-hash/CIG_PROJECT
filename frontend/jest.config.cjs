module.exports = {
  testEnvironment: "jsdom",
  setupFilesAfterEnv: ["<rootDir>/src/test/setupTests.js"],
  testMatch: ["**/src/**/*.test.jsx"],
  moduleNameMapper: {
    "\\.(css|less|scss)$": "<rootDir>/src/test/styleMock.js"
  },
  transform: {
    "^.+\\.[jt]sx?$": "babel-jest"
  }
};
