function cosineSimilarity(leftVector, rightVector) {
  if (!Array.isArray(leftVector) || !Array.isArray(rightVector)) {
    return 0;
  }

  if (leftVector.length !== rightVector.length || leftVector.length === 0) {
    return 0;
  }

  let dotProduct = 0;
  let leftMagnitude = 0;
  let rightMagnitude = 0;

  for (let index = 0; index < leftVector.length; index += 1) {
    const leftValue = Number(leftVector[index]);
    const rightValue = Number(rightVector[index]);

    if (!Number.isFinite(leftValue) || !Number.isFinite(rightValue)) {
      return 0;
    }

    dotProduct += leftValue * rightValue;
    leftMagnitude += leftValue * leftValue;
    rightMagnitude += rightValue * rightValue;
  }

  if (leftMagnitude === 0 || rightMagnitude === 0) {
    return 0;
  }

  return dotProduct / (Math.sqrt(leftMagnitude) * Math.sqrt(rightMagnitude));
}

module.exports = {
  cosineSimilarity
};
