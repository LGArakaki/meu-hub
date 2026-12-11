# Meu Hub — Gestão Pessoal Integrada (PWA)

Aplicativo web progressivo (PWA) de gestão pessoal que reúne **Início**, **Meu Ponto**, **Minhas Finanças** e **Meus Documentos** em um único lugar, funcionando offline diretamente no navegador com armazenamento local no dispositivo (`localStorage` e `IndexedDB`), sem servidores externos ou assinaturas.

Aplicativo publicado: **https://lgarakaki.github.io/meu-hub/**

---

## Módulos e Funcionalidades

### 1. Início (Painel Geral)
- **Resumo do mês atual**: renda prevista, renda recebida, despesas, saldo das contas, patrimônio líquido consolidado, valores a receber do ponto, horas trabalhadas e progresso das metas.
- **Alertas inteligentes**: ponto em aberto, vencimentos próximos (contas fixas e dívidas) e documentos vencidos ou próximos do vencimento.
- **Atividades recentes** integradas entre Ponto, Finanças e Pagamentos, com **Modo Privacidade** para ocultar valores na tela.

### 2. Meu Ponto
- **Cadastro de múltiplas empresas** com moeda própria (`JPY`, `BRL`, `USD`, `EUR`), valor/hora, bônus por hora e ajudas de custo (aluguel, combustível mensal, combustível por dia trabalhado, assiduidade e outros).
- **Regras de jornada flexíveis**:
  - Hora extra, adicional noturno (aceita percentuais decimais, como `28,5%`), adicionais de sábado e domingo e janela noturna configurável.
  - Escolha da **regra de virada de sábado/domingo**: calcular apenas pelo **dia de entrada** (ex.: turno de sexta à noite não conta sábado) ou **minuto a minuto** após `00:00`.
  - Regra de acúmulo dos percentuais (aplicar apenas o maior `%` ou somar os aplicáveis) e intervalos diurnos/noturnos.
- **Fechamento e pagamento**: dia de fechamento configurável e dia de pagamento (no mesmo mês ou no mês seguinte) com ajuste automático para **sexta-feira anterior**, **segunda-feira seguinte** ou **data exata** quando cair no fim de semana.
- **Preservação histórica (`rateSnapshot`)**: alterações futuras nas taxas da empresa não distorcem cálculos de períodos anteriores já registrados.
- **Conferência de Pagamento**: compare o salário estimado pelo Meu Ponto com o bruto informado no holerite, descontos e valor líquido recebido, anexando o holerite e marcando a situação (`Conferido`, `Divergente` ou `Pendente`).
- **Relatórios e exportação**: relatórios individuais por empresa e consolidado geral, gráficos diários e exportação para **Excel (`.xlsx`)**, **CSV** e **PDF**.

### 3. Minhas Finanças
- **Integração com o Meu Ponto**: alternância entre *Estimativa bruta do mês* e *Apenas pagamentos recebidos*, evitando dupla contagem de salários.
- **Contas, lançamentos e transferências**: registro de receitas, despesas, parcelamentos e transferências entre contas (inclusive entre moedas diferentes, sem contabilizar transferências como receita ou despesa).
- **Saldos temporais**: distinção clara entre **Saldo atual (hoje)**, **Fechamento do mês** e **Saldo previsto**.
- **Sistema multi-moeda (`JPY`, `BRL`, `USD`, `EUR`)**: histórico de cotações manuais, alerta para cotações com mais de 30 dias, triangulação rastreável e separação automática de moedas quando não houver cotação válida.
- **Análise de gastos e categorias**: categorias personalizáveis para entradas e saídas, tetos de gastos por categoria, gráfico de distribuição e evolução dos últimos 6 meses.
- **Carteira de Investimentos & Minha Evolução**: acompanhamento de patrimônio líquido (`contas + investimentos + outros ativos - dívidas - parcelas futuras`), registro separado de **Aportes**, **Rendimentos** e **Variação cambial**, fotos patrimoniais mensais e gráficos **Mensal** e **Anual**.
- **Metas Financeiras**: definição de prazo e cálculo automático do valor sugerido por dia, semana ou mês, com histórico de depósitos.
- **Calendário Financeiro**: visão mensal integrada com pagamentos previstos do ponto, salários recebidos, contas fixas, vencimentos, parcelas de dívidas, metas e alertas de documentos.

### 4. Meus Documentos
- Digitalização pela câmera ou envio de imagens e PDFs salvos localmente no `IndexedDB`.
- Organização por pastas, busca rápida, assinatura digital, controle de validade com alertas, exportação em PDF e suporte a OCR.

---

## Segurança, Privacidade e Backup
- **PIN de 6 dígitos (`PBKDF2`)** com bloqueio automático após inatividade em segundo plano.
- **Backup unificado criptografado (`.mhbk`)**: protege todos os dados do aplicativo, holerites e documentos com senha (`AES-GCM` + `SHA-256`) e restauração transacional com rollback em caso de erro.
- **Recuperação contra corrupção**: caso o armazenamento do navegador falhe na leitura, o conteúdo bruto é preservado para diagnóstico antes de qualquer sobrescrita.

---

## Como usar no dia a dia
1. **Configure suas empresas** em **Ponto > +**: defina valor/hora, adicionais, regra de virada, dia de fechamento e dia de pagamento.
2. **Registre seus turnos**: marque entrada, saída, intervalos, folgas ou faltas.
3. **Acompanhe e confira**: ao receber o salário, use **Conferência de Pagamento** para validar bruto, descontos, líquido e anexar o holerite.
4. **Organize suas finanças**: cadastre suas contas, lançamentos, cotações (se usar mais de uma moeda), metas e investimentos.
5. **Personalize**: no menu lateral (**Ajustes**), alterne entre **Tema Claro**, **Tema Escuro** ou **Automático**, e ative o efeito opcional **Liquid Glass**.
6. **Faça backup regularmente**: exporte um arquivo `.mhbk` nos ajustes para manter uma cópia segura dos seus dados.

---

## Como publicar ou atualizar no GitHub Pages
1. Extraia o arquivo `.zip` do projeto (todos os 14 arquivos ficam soltos na mesma pasta, sem subpastas).
2. No repositório do GitHub, acesse **Add file > Upload files**, selecione todos os arquivos extraídos de uma só vez e faça o commit na branch `main`.
3. Em **Settings > Pages**, selecione a branch `main` e a pasta `/ (root)` para manter o aplicativo publicado e instalável como PWA.
