import { supa, estado, msgErro, carregarApoio } from '../supa.js';
import { el, esc, toast, vazio, opcoes, lerForm, abrirModal, comCarregando, confirmar } from '../ui.js';

export async function paginaCargos({ rota } = {}) {
  const soTrilhas = rota === 'trilhas';
  const w = el(`<div>
    ${soTrilhas ? `<div class="cab-pagina"><div><h1>Trilhas de treinamento</h1><p>As trilhas na ordem da carreira. Use <strong>↑ ↓</strong> ao lado da trilha para mudar a ordem das trilhas, e <strong>↑ ↓</strong> na frente do curso para mudar a ordem dos cursos dentro dela. <strong>Excluir</strong> tira o curso da trilha; <strong>Excluir trilha</strong> apaga a trilha inteira. A exclusão vale para o sistema todo.</p></div><div class="acoes"><a class="btn claro" href="#/cargos">🗂️ Cargos e setores</a></div></div>` : ''}
    <div class="cab-pagina" ${soTrilhas ? 'style="display:none"' : ''}><div><h1>Cargos e setores</h1><p>As funções da rede. Cada cargo pode ter uma trilha de treinamentos atribuída automaticamente.</p></div>
      <div class="acoes"><button class="btn claro" id="novo-setor">+ Novo setor</button><button class="btn" id="novo-cargo">+ Novo cargo</button></div></div>
    <div class="grade lado" ${soTrilhas ? 'style="display:none"' : ''}>
      <div class="card"><div class="card-cab"><h3>Cargos</h3><span class="muted pequeno" id="qtd"></span></div>
        <div class="tabela-wrap"><table class="tabela"><thead><tr><th>Cargo</th><th>Setor</th><th class="num">Pessoas</th><th>Trilha automática</th><th>Situação</th></tr></thead><tbody id="cargos"></tbody></table></div></div>
      <div class="card"><div class="card-cab"><h3>Setores</h3></div><ul class="lista-simples" id="setores"></ul></div>
    </div>
    <div class="card" style="margin-top:18px"><div class="card-cab"><h3>Trilhas</h3><span class="muted pequeno" id="qtd-trilhas"></span></div>
      <p class="muted pequeno" style="margin:0 0 10px">Excluir uma trilha tira dela os treinamentos que ainda não foram iniciados. O que já está em andamento ou concluído (e os certificados) fica no histórico.</p>
      <div id="trilhas"></div></div>
    </div>`);

  let qtdPorCargo = {}, trilhasPorCargo = {}, todasTrilhas = [];
  const TIPO_TRILHA = { integracao: 'Integração', obrigatorio: 'Obrigatória', funcao: 'Função' };
  // Fluxo da carreira: entrada -> atendimento -> produção -> liderança
  const AREAS = [
    ['entrada', '1. Entrada na empresa', 'Todo mundo faz primeiro'],
    ['atendimento', '2. Atendimento e caixa', ''],
    ['producao', '3. Produção', ''],
    ['lideranca', '4. Liderança', 'Subgerente → Gerente → Supervisor'],
    ['apoio', '5. Apoio', ''],
  ];
  const ORDEM_FUNCAO = ['Atendente', 'Garçom', 'Caixa', 'Auxiliar de cozinha', 'Cozinheiro', 'Assador de frango', 'Saladeiro(a)', 'Pizzaiolo',
    'Auxiliar de padeiro', 'Padeiro', 'Auxiliar de confeitaria', 'Confeiteiro(a)', 'Subgerente', 'Gerente', 'Supervisor de operações', 'Serviços gerais'];
  const areaDe = (t) => {
    if (t.tipo !== 'funcao') return 'entrada';
    const n = (t.cargo_id && estado.cargos.find((c) => c.id === t.cargo_id)?.nome) || t.nome;
    if (/^Atendimento|Caixa|Atendente|Garçom/i.test(t.nome + ' ' + n)) return 'atendimento';
    if (/^Produção|cozinh|padeir|confeit|pizza|salad|assador/i.test(t.nome + ' ' + n)) return 'producao';
    if (/Liderança|gerente|supervisor/i.test(t.nome + ' ' + n)) return 'lideranca';
    return 'apoio';
  };
  const posTrilha = (t) => {
    if (t.tipo === 'integracao') return -2;
    if (t.tipo === 'obrigatorio') return -1;
    const n = estado.cargos.find((c) => c.id === t.cargo_id)?.nome || '';
    const i = ORDEM_FUNCAO.indexOf(n);
    return i < 0 ? 99 : i;
  };
  const carregar = async () => {
    await carregarApoio();
    const [p, t] = await Promise.all([
      supa.from('perfis').select('cargo_id').eq('ativo', true),
      supa.from('trilhas').select('id,nome,tipo,cargo_id,ativo,ordem,trilha_cursos(curso_id,ordem,cursos(titulo,status))').order('ordem').order('nome'),
    ]);
    qtdPorCargo = {}; (p.data || []).forEach((x) => { if (x.cargo_id) qtdPorCargo[x.cargo_id] = (qtdPorCargo[x.cargo_id] || 0) + 1; });
    todasTrilhas = t.data || [];
    trilhasPorCargo = {}; todasTrilhas.filter((x) => x.ativo).forEach((x) => { if (x.cargo_id) (trilhasPorCargo[x.cargo_id] = trilhasPorCargo[x.cargo_id] || []).push(x); });
    desenhar();
  };
  const desenhar = () => {
    const setorNome = (id) => estado.setores.find((s) => s.id === id)?.nome || '—';
    w.querySelector('#qtd').textContent = `${estado.cargos.length} cargo(s)`;
    w.querySelector('#cargos').innerHTML = estado.cargos.length ? estado.cargos.map((c) => `
      <tr class="clicavel" data-id="${c.id}"><td><strong>${esc(c.nome)}</strong>${c.descricao ? `<div class="muted pequeno">${esc(c.descricao)}</div>` : ''}</td>
      <td>${esc(setorNome(c.setor_id))}</td><td class="num">${qtdPorCargo[c.id] || 0}</td>
      <td class="pequeno">${(trilhasPorCargo[c.id] || []).map((t) => `${esc(t.nome)} <span class="muted">(${t.trilha_cursos.length} cursos)</span>`).join('<br>') || '<span class="muted">Só a integração</span>'}</td>
      <td>${c.ativo ? '<span class="tag verde">Ativo</span>' : '<span class="tag cinza">Inativo</span>'}</td></tr>`).join('')
      : `<tr><td colspan="5">${vazio('Nenhum cargo cadastrado.')}</td></tr>`;
    const cargoNome = (id) => estado.cargos.find((c) => c.id === id)?.nome || '—';
    w.querySelector('#qtd-trilhas').textContent = `${todasTrilhas.length} trilha(s)`;
    const box = w.querySelector('#trilhas');
    if (!todasTrilhas.length) { box.innerHTML = vazio('Nenhuma trilha.'); }
    else {
      const AREA_NOME = Object.fromEntries(AREAS.map(([k, n]) => [k, n.replace(/^\d+\. /, '')]));
      box.innerHTML = `<div class="tabela-wrap"><table class="tabela"><tbody>${todasTrilhas.map((t, ti) => {
        const cursos = [...t.trilha_cursos].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0));
        return `<tr data-trilha="${t.id}"><td style="width:34%;vertical-align:top">
          <div style="display:flex;gap:8px;align-items:flex-start">
            <div style="display:flex;flex-direction:column;gap:4px">
              <button class="btn claro pequeno" style="padding:2px 8px" title="Subir trilha" data-t-sobe="${ti}" ${ti ? '' : 'disabled'}>↑</button>
              <button class="btn claro pequeno" style="padding:2px 8px" title="Descer trilha" data-t-desce="${ti}" ${ti < todasTrilhas.length - 1 ? '' : 'disabled'}>↓</button></div>
            <div><strong>${ti + 1}. ${esc(t.nome)}</strong>${t.ativo ? '' : ' <span class="tag cinza">Inativa</span>'}
              <div class="muted pequeno">${esc(AREA_NOME[areaDe(t)] || '')} · ${esc(t.cargo_id ? cargoNome(t.cargo_id) : 'Todos')} · ${cursos.length} curso(s)</div>
              <button class="btn perigo pequeno" style="margin-top:6px" data-del-trilha="${t.id}">🗑 Excluir trilha</button></div></div></td>
        <td class="pequeno" style="vertical-align:top">${cursos.map((x, i) => `<div style="display:flex;align-items:center;gap:6px;padding:3px 0;border-bottom:1px dashed #eee">
          <span style="flex:1">${i + 1}. ${esc(x.cursos?.titulo || '?')}${x.cursos?.status === 'arquivado' ? ' <span class="muted">(arquivado)</span>' : ''}</span>
          <button class="btn claro pequeno" style="padding:2px 8px" title="Subir curso" data-c-mov="${t.id}|${i}|-1" ${i ? '' : 'disabled'}>↑</button>
          <button class="btn claro pequeno" style="padding:2px 8px" title="Descer curso" data-c-mov="${t.id}|${i}|1" ${i < cursos.length - 1 ? '' : 'disabled'}>↓</button>
          <button class="btn perigo pequeno" style="padding:2px 10px" data-rem-curso="${t.id}|${x.curso_id}">Excluir</button></div>`).join('') || '<span class="muted">Sem cursos</span>'}</td></tr>`;
      }).join('')}</tbody></table></div>`;
    }
    w.querySelector('#setores').innerHTML = estado.setores.map((s) => {
      const n = estado.cargos.filter((c) => c.setor_id === s.id).length;
      return `<li><div class="principal"><strong>${esc(s.nome)}</strong><span>${n} cargo(s)</span></div>
        <button class="btn claro pequeno" data-ed-setor="${s.id}">Editar</button>${n ? '' : `<button class="btn perigo pequeno" data-del-setor="${s.id}">Excluir</button>`}</li>`;
    }).join('') || `<li>${vazio('Nenhum setor.')}</li>`;
  };

  const formSetor = (s) => {
    const form = el(`<form><div class="campo"><label>Nome do setor *</label><input class="entrada" name="nome" value="${esc(s?.nome || '')}" required></div></form>`);
    const { el: m, fechar } = abrirModal({ titulo: s ? 'Editar setor' : 'Novo setor', corpo: form, tamanho: 'estreito',
      rodape: `<button class="btn claro" data-c>Cancelar</button><button class="btn" data-s>Salvar</button>` });
    m.querySelector('[data-c]').onclick = fechar;
    const salvar = async (ev) => {
      ev?.preventDefault();
      const d = lerForm(form);
      if (!d.nome) return toast('Informe o nome.', 'erro');
      await comCarregando(m.querySelector('[data-s]'), async () => {
        const { error } = s ? await supa.from('setores').update(d).eq('id', s.id) : await supa.from('setores').insert(d);
        if (error) return toast(msgErro(error), 'erro');
        toast('Setor salvo.'); fechar(); carregar();
      });
    };
    m.querySelector('[data-s]').onclick = salvar; form.onsubmit = salvar;
  };

  const formCargo = (c) => {
    const form = el(`<form novalidate><div class="grade-form">
      <div class="campo inteiro"><label>Nome do cargo *</label><input class="entrada" name="nome" value="${esc(c?.nome || '')}" required></div>
      <div class="campo"><label>Setor</label><select class="entrada" name="setor_id">${opcoes(estado.setores, c?.setor_id, { vazio: 'Sem setor' })}</select></div>
      <div class="campo" style="align-self:end"><label class="check"><input type="checkbox" name="ativo" ${c?.ativo !== false ? 'checked' : ''}> Cargo ativo</label></div>
      <div class="campo inteiro"><label>Descrição</label><textarea class="entrada" name="descricao" placeholder="Principais atividades da função">${esc(c?.descricao || '')}</textarea></div>
    </div></form>`);
    const { el: m, fechar } = abrirModal({ titulo: c ? 'Editar cargo' : 'Novo cargo', corpo: form,
      rodape: `${c && !qtdPorCargo[c.id] ? '<button class="btn perigo" data-del style="margin-right:auto">Excluir</button>' : ''}<button class="btn claro" data-c>Cancelar</button><button class="btn" data-s>Salvar</button>` });
    m.querySelector('[data-c]').onclick = fechar;
    m.querySelector('[data-del]')?.addEventListener('click', async () => {
      if (!(await confirmar(`Excluir o cargo "${c.nome}"? As trilhas ligadas a ele também serão excluídas.`, { botao: 'Excluir', perigo: true }))) return;
      const { error } = await supa.from('cargos').delete().eq('id', c.id);
      if (error) return toast(msgErro(error), 'erro');
      toast('Cargo excluído.'); fechar(); carregar();
    });
    m.querySelector('[data-s]').onclick = async (ev) => {
      const d = lerForm(form);
      if (!d.nome) return toast('Informe o nome do cargo.', 'erro');
      await comCarregando(ev.currentTarget, async () => {
        const { error } = c ? await supa.from('cargos').update(d).eq('id', c.id) : await supa.from('cargos').insert(d);
        if (error) return toast(msgErro(error), 'erro');
        toast('Cargo salvo.'); fechar(); carregar();
      });
    };
  };

  // ---- remover um curso de uma trilha ----
  const removerCurso = async (t, cursoId, titulo) => {
    if (!(await confirmar(`Excluir o curso "${titulo}" da trilha "${t.nome}"? O curso continua existindo; só sai desta trilha.`, { titulo: 'Excluir curso da trilha', botao: 'Excluir', perigo: true }))) return false;
    let { error } = await supa.from('trilha_cursos').delete().eq('trilha_id', t.id).eq('curso_id', cursoId);
    if (!error && t.tipo === 'funcao' && t.cargo_id) ({ error } = await supa.from('curso_cargos').delete().eq('cargo_id', t.cargo_id).eq('curso_id', cursoId));
    if (!error) ({ error } = await supa.from('atribuicoes').delete().eq('trilha_id', t.id).eq('curso_id', cursoId).eq('status', 'nao_iniciado'));
    if (error) { toast(msgErro(error), 'erro'); return false; }
    toast('Curso excluído da trilha.');
    return true;
  };

  // ---- cursos dentro da trilha: ordem e remoção ----
  const formTrilha = async (t) => {
    const corpo = el('<div></div>');
    const { el: m, fechar } = abrirModal({ titulo: `Cursos da trilha: ${t.nome}`, corpo,
      rodape: `<button class="btn claro" data-c>Fechar</button>` });
    m.querySelector('[data-c]').onclick = () => { fechar(); carregar(); };
    const desenharLista = async () => {
      const { data, error } = await supa.from('trilha_cursos').select('curso_id,ordem,cursos(titulo,status,categorias(nome))').eq('trilha_id', t.id).order('ordem');
      if (error) { corpo.innerHTML = vazio(msgErro(error)); return; }
      const itens = data || [];
      corpo.innerHTML = `<p class="muted pequeno" style="margin-top:0">Use ↑ ↓ para mudar a ordem em que a pessoa faz os cursos. "Remover" tira o curso só desta trilha (o curso continua existindo). Quem ainda não começou o curso deixa de recebê-lo por esta trilha.</p>
        ${itens.length ? `<ul class="lista-simples">${itens.map((x, i) => `<li>
          <span class="posicao">${i + 1}</span>
          <div class="principal"><strong>${esc(x.cursos?.titulo || '?')}</strong><span>${esc(x.cursos?.categorias?.nome || '')}${x.cursos?.status === 'arquivado' ? ' · arquivado' : ''}</span></div>
          <button class="btn claro pequeno" data-sobe="${i}" ${i ? '' : 'disabled'}>↑</button>
          <button class="btn claro pequeno" data-desce="${i}" ${i < itens.length - 1 ? '' : 'disabled'}>↓</button>
          <button class="btn perigo pequeno" data-rem="${x.curso_id}">Remover</button></li>`).join('')}</ul>` : vazio('Esta trilha não tem cursos.')}`;
      const trocar = async (a, b) => {
        const lista = itens.map((x) => x.curso_id);
        [lista[a], lista[b]] = [lista[b], lista[a]];
        const res = await Promise.all(lista.map((cid, i) => supa.from('trilha_cursos').update({ ordem: i + 1 }).eq('trilha_id', t.id).eq('curso_id', cid)));
        const e = res.find((r) => r.error); if (e) toast(msgErro(e.error), 'erro');
        desenharLista();
      };
      corpo.querySelectorAll('[data-sobe]').forEach((b) => (b.onclick = () => trocar(+b.dataset.sobe, +b.dataset.sobe - 1)));
      corpo.querySelectorAll('[data-desce]').forEach((b) => (b.onclick = () => trocar(+b.dataset.desce, +b.dataset.desce + 1)));
      corpo.querySelectorAll('[data-rem]').forEach((b) => (b.onclick = async () => {
        const x = itens.find((i) => i.curso_id === b.dataset.rem);
        if (await removerCurso(t, x.curso_id, x.cursos?.titulo || '')) desenharLista();
      }));
    };
    await desenharLista();
  };

  w.querySelector('#novo-setor').onclick = () => formSetor(null);
  w.querySelector('#novo-cargo').onclick = () => formCargo(null);
  w.addEventListener('click', async (e) => {
    const tm = e.target.closest('[data-t-sobe],[data-t-desce]');
    if (tm) {
      const i = +(tm.dataset.tSobe ?? tm.dataset.tDesce), j = tm.dataset.tSobe != null ? i - 1 : i + 1;
      const l = [...todasTrilhas]; [l[i], l[j]] = [l[j], l[i]];
      const res = await Promise.all(l.map((t, k) => supa.from('trilhas').update({ ordem: k + 1 }).eq('id', t.id)));
      const er = res.find((r) => r.error); if (er) toast(msgErro(er.error), 'erro');
      return carregar();
    }
    const cm = e.target.closest('[data-c-mov]');
    if (cm) {
      const [tid, si, sd] = cm.dataset.cMov.split('|'); const i = +si, j = i + +sd;
      const t = todasTrilhas.find((x) => x.id === tid);
      const l = [...t.trilha_cursos].sort((a, b) => (a.ordem ?? 0) - (b.ordem ?? 0)).map((x) => x.curso_id);
      [l[i], l[j]] = [l[j], l[i]];
      const res = await Promise.all(l.map((cid, k) => supa.from('trilha_cursos').update({ ordem: k + 1 }).eq('trilha_id', tid).eq('curso_id', cid)));
      const er = res.find((r) => r.error); if (er) toast(msgErro(er.error), 'erro');
      return carregar();
    }
    const rc = e.target.closest('[data-rem-curso]');
    if (rc) {
      const [tid, cid] = rc.dataset.remCurso.split('|');
      const t = todasTrilhas.find((x) => x.id === tid);
      const titulo = t.trilha_cursos.find((x) => x.curso_id === cid)?.cursos?.titulo || '';
      if (await removerCurso(t, cid, titulo)) carregar();
      return;
    }
    const verT = e.target.closest('[data-ver-trilha]');
    if (verT) return formTrilha(todasTrilhas.find((x) => x.id === (verT.dataset.verTrilha || verT.dataset.trilha)));
    const tr = e.target.closest('tr[data-id]');
    if (tr) return formCargo(estado.cargos.find((c) => c.id === tr.dataset.id));
    const ed = e.target.closest('[data-ed-setor]');
    if (ed) return formSetor(estado.setores.find((s) => s.id === ed.dataset.edSetor));
    const delT = e.target.closest('[data-del-trilha]');
    if (delT) {
      const t = todasTrilhas.find((x) => x.id === delT.dataset.delTrilha);
      if (!(await confirmar(`Excluir a trilha "${t.nome}"? Os treinamentos dela que ainda não foram iniciados saem das pessoas. O que já foi feito fica no histórico. Não dá para desfazer.`, { titulo: 'Excluir trilha', botao: 'Excluir trilha', perigo: true }))) return;
      // exclusão geral: tira a ligação dos cursos com o cargo, os treinamentos não iniciados e a trilha
      const ids = t.trilha_cursos.map((x) => x.curso_id);
      let error = null;
      if (t.tipo === 'funcao' && t.cargo_id && ids.length) ({ error } = await supa.from('curso_cargos').delete().eq('cargo_id', t.cargo_id).in('curso_id', ids));
      if (!error) ({ error } = await supa.from('atribuicoes').delete().eq('trilha_id', t.id).eq('status', 'nao_iniciado'));
      if (!error) ({ error } = await supa.from('trilhas').delete().eq('id', t.id));
      if (error) return toast(msgErro(error), 'erro');
      toast('Trilha excluída de todo o sistema.');
      return carregar();
    }
    const del = e.target.closest('[data-del-setor]');
    if (del) {
      const s = estado.setores.find((x) => x.id === del.dataset.delSetor);
      if (!(await confirmar(`Excluir o setor "${s.nome}"?`, { botao: 'Excluir', perigo: true }))) return;
      const { error } = await supa.from('setores').delete().eq('id', s.id);
      if (error) return toast(msgErro(error), 'erro');
      toast('Setor excluído.'); carregar();
    }
  });
  await carregar();
  return w;
}
