// Cálculo do ROI por evento, usado pelo painel e pelo relatório.
// ROI = (Retorno − Investimento) ÷ Investimento × 100
// Retorno = soma dos valores de negócios marcados para entrar no cálculo.
window.ROI = (() => {
  const brl = n => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const int = n => (Number(n) || 0).toLocaleString('pt-BR');
  const pct = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + '%';
  // Aceita "1.234,56", "1234,56", "1234.56" e "R$ 1.234". Retorna NaN se não for um valor válido.
  function parseBRL(x) {
    let s = String(x ?? '').replace(/R\$|\s/g, '');
    if (!s) return 0;
    if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
    else if (/^\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, '');
    const n = Number(s);
    return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
  }
  const money2 = n => (Number(n) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function calc(roi) {
    const n = roi.negocios || {}, custo = (roi.custos || []).reduce((s, c) => s + (Number(c.valor) || 0), 0);
    const retorno = (roi.retorno || []).reduce((s, k) => s + (Number(n[k]) || 0), 0);
    const por = d => d > 0 && custo > 0 ? custo / d : null;
    return {
      custo, retorno,
      roi: custo > 0 ? (retorno - custo) / custo * 100 : null,
      mult: custo > 0 ? retorno / custo : null,
      porVisitante: por(n.visitantes), porLead: por(n.leads), porConta: por(n.contas), porProposta: por(n.propostas),
      contasPor100: n.visitantes > 0 ? (n.contas || 0) / n.visitantes * 100 : null,
      leadsParaContas: n.leads > 0 ? (n.contas || 0) / n.leads * 100 : null,
    };
  }
  return { brl, int, pct, parseBRL, money2, calc };
})();
