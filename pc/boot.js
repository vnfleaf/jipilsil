const boot = guard(async () => {
  const i = await api.init(); cfg = i.cfg; delete cfg.at; root = i.root; g = i.g; drawG(); if (typeof cfg.font !== 'string') cfg.font = 'batang'; look(); act(); drawModels(); $('#cperm').value = cfg.perm ?? 'notes'; aw(); if (!api.web && (cfg.cc ?? cfg.side === 'claude')) openClaude(true, true); $('#aside').hidden = !!cfg.noside; $('#sideBtn').classList.toggle('off', !!cfg.noside); home = await api.home();
  if (i.works.includes(cfg.last?.work)) await openWork(cfg.last.work, cfg.last); else await goHome();
  const f = await api.ready(); if (f.length) await openFile(f);
  if (i.held.length) toast(`이 PC에서 드라이브로 못 올린 글이 있었습니다: ${i.held.map(nameOf).join(', ')}. 다른 PC에서 고친 원고를 열었고, 못 올린 글은 이전 버전에 있습니다`, 12000);
  if (i.recovered.length) toast(`지난번에 저장하지 못한 원고 ${i.recovered.length}개를 복구했습니다`, 8000);
});
boot();
