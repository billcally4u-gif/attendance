function euclideanDistance(a, b) {
  if (!a || !b || a.length !== b.length) return Infinity;
  return Math.sqrt(a.reduce((sum, v, i) => sum + (v - b[i]) ** 2, 0));
}

function isMatch(encoding1, encoding2, threshold = 0.45) {
  const a = typeof encoding1 === 'string' ? JSON.parse(encoding1) : encoding1;
  const b = typeof encoding2 === 'string' ? JSON.parse(encoding2) : encoding2;
  return euclideanDistance(a, b) <= threshold;
}

module.exports = { euclideanDistance, isMatch };
