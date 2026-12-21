// Comparaison ligne à ligne entre deux versions (plus longue sous-séquence commune).
// Sert à prévisualiser une modification proposée par Aura avant de l'enregistrer.
export function lineDiff(a, b) {
  const A = String(a ?? '').split('\n'), B = String(b ?? '').split('\n');
  if (A.length * B.length > 4_000_000) return [{ op: 'del', text: '(fichiers trop longs pour une comparaison détaillée)' }];
  const n = A.length, m = B.length;
  const dp = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) dp[i][j] = A[i] === B[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out = [];
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (A[i] === B[j]) { out.push({ op: 'eq', text: A[i] }); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) out.push({ op: 'del', text: A[i++] });
    else out.push({ op: 'add', text: B[j++] });
  }
  while (i < n) out.push({ op: 'del', text: A[i++] });
  while (j < m) out.push({ op: 'add', text: B[j++] });
  return out;
}

export function diffStats(d) {
  return { added: d.filter((x) => x.op === 'add').length, removed: d.filter((x) => x.op === 'del').length };
}
