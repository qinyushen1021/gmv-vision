
import React, { useState, useMemo, useEffect } from 'react';
import { 
  Calculator, Target, TrendingUp, Save, Plus, Trash2, Info, 
  RefreshCcw, Sparkles, Layers, Zap, History, RotateCcw, User, 
  Clock, Edit3, Check
} from 'lucide-react';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Cell
} from 'recharts';
import { ChannelConfig, FactorConfig, ModelResult, Parameter } from './types';

const INITIAL_CHANNELS: ChannelConfig[] = [
  { 
    id: 'ch_1', name: '公众号文章', enabled: true, 
    leads: { value: 350, isTarget: false }, 
    cpl: { value: 80, isTarget: false }, 
    saleCvr: { value: 0.015, isTarget: false },
    factors: [] 
  },
  { 
    id: 'ch_2', name: '百度搜索', enabled: true, 
    leads: { value: 130, isTarget: false }, 
    cpl: { value: 70, isTarget: false }, 
    saleCvr: { value: 0.025, isTarget: false },
    factors: []
  },
  { 
    id: 'ch_3', name: '小程序', enabled: true, 
    leads: { value: 120, isTarget: false }, 
    cpl: { value: 0, isTarget: false }, 
    saleCvr: { value: 0.025, isTarget: false },
    factors: []
  },
];

const INITIAL_FACTORS: FactorConfig[] = [
  { id: 'marketing_linkage', name: '全局联动因子', enabled: true, value: { value: 1.0, isTarget: false }, description: '全渠道协同效应', responsiblePerson: '', implementationDate: '' },
];

const App: React.FC = () => {
  // 从本地存储初始化状态
  const [channels, setChannels] = useState<ChannelConfig[]>(() => {
    const saved = localStorage.getItem('dg_current_channels_v10');
    return saved ? JSON.parse(saved) : INITIAL_CHANNELS;
  });
  const [globalFactors, setGlobalFactors] = useState<FactorConfig[]>(() => {
    const saved = localStorage.getItem('dg_current_global_factors_v10');
    return saved ? JSON.parse(saved) : INITIAL_FACTORS;
  });
  const [aov, setAov] = useState<Parameter>(() => {
    const saved = localStorage.getItem('dg_current_aov_v10');
    return saved ? JSON.parse(saved) : { value: 20000, isTarget: false };
  });
  const [history, setHistory] = useState<any[]>(() => {
    const saved = localStorage.getItem('dg_history_v10');
    return saved ? JSON.parse(saved) : [];
  });
  
  // 编辑状态
  const [editingHistoryId, setEditingHistoryId] = useState<number | null>(null);
  const [tempLabel, setTempLabel] = useState("");

  // 实时自动保存
  useEffect(() => {
    localStorage.setItem('dg_current_channels_v10', JSON.stringify(channels));
    localStorage.setItem('dg_current_global_factors_v10', JSON.stringify(globalFactors));
    localStorage.setItem('dg_current_aov_v10', JSON.stringify(aov));
  }, [channels, globalFactors, aov]);

  useEffect(() => {
    localStorage.setItem('dg_history_v10', JSON.stringify(history));
  }, [history]);

  // 保存历史版本
  const saveSnapshot = () => {
    const label = prompt("请输入此版本的备注名称：", `演算版本 ${new Date().toLocaleTimeString()}`);
    if (label === null) return;
    
    const snapshot = {
      id: Date.now(),
      timestamp: new Date().toLocaleString(),
      label: label || "未命名版本",
      data: { channels, globalFactors, aov },
      metrics: {
        gmv: results.gmv,
        roi: results.roi,
        totalLeads: results.totalLeads
      }
    };
    setHistory([snapshot, ...history].slice(0, 50));
  };

  const renameHistory = (id: number, newLabel: string) => {
    setHistory(history.map(h => h.id === id ? { ...h, label: newLabel } : h));
    setEditingHistoryId(null);
  };

  // 恢复版本
  const restoreVersion = (version: any) => {
    if (window.confirm(`确定恢复到版本: "${version.label}" 吗？`)) {
      setChannels(version.data.channels);
      setGlobalFactors(version.data.globalFactors);
      setAov(version.data.aov);
    }
  };

  // 核心演算逻辑
  const results = useMemo((): ModelResult => {
    const globalLinkage = globalFactors
      .filter(f => f.enabled)
      .reduce((acc, cur) => acc * cur.value.value, 1.0);

    const channelResults = channels.map(c => {
      if (!c.enabled) return { id: c.id, name: c.name, leads: 0, cost: 0, sales: 0, revenue: 0, roi: 0, channelLinkage: 1 };
      
      const channelLinkage = c.factors
        .filter(f => f.enabled)
        .reduce((acc, cur) => acc * cur.value.value, 1.0);

      const rawLeads = c.leads.value;
      const cost = rawLeads * c.cpl.value;
      const sales = rawLeads * c.saleCvr.value * globalLinkage * channelLinkage;
      const revenue = sales * aov.value;
      const channelRoi = cost > 0 ? revenue / cost : (revenue > 0 ? Infinity : 0);
      
      return { id: c.id, name: c.name, leads: rawLeads, cost, sales, revenue, roi: channelRoi, channelLinkage };
    });

    const totalLeads = channelResults.reduce((acc, cur) => acc + cur.leads, 0);
    const totalCost = channelResults.reduce((acc, cur) => acc + cur.cost, 0);
    const totalSales = channelResults.reduce((acc, cur) => acc + cur.sales, 0);
    const totalRevenue = channelResults.reduce((acc, cur) => acc + cur.revenue, 0);
    const roi = totalCost > 0 ? totalRevenue / totalCost : 0;

    return { 
      channels: channelResults, totalLeads, totalCost, totalSales, gmv: totalRevenue, roi,
      healthStatus: roi >= 3.0 ? 'Healthy' : roi >= 1.5 ? 'Warning' : 'Critical',
      globalLinkageFactor: globalLinkage
    };
  }, [channels, globalFactors, aov]);

  const InputWithTarget = ({ label, param, onUpdate, min = 0, max = 1000, step = 1, isPercent = false, color = "indigo" }: any) => (
    <div className="space-y-2 flex-1">
      <div className="flex justify-between items-center">
        <label className="flex items-center gap-2 cursor-pointer group">
          <input 
            type="checkbox" checked={param.isTarget} 
            onChange={(e) => onUpdate({ isTarget: e.target.checked })}
            className={`w-3 h-3 rounded border-slate-300 text-${color}-600 focus:ring-offset-0`}
          />
          <span className={`text-[9px] font-black uppercase tracking-wider ${param.isTarget ? `text-${color}-600` : 'text-slate-400'}`}>
            {label} {param.isTarget && <Sparkles size={8} className="inline ml-1" />}
          </span>
        </label>
        <div className="flex items-center gap-1">
          <input 
            type="number" 
            value={isPercent ? Number((param.value * 100).toFixed(2)) : param.value}
            onChange={(e) => onUpdate({ value: isPercent ? Number(e.target.value) / 100 : Number(e.target.value) })}
            className="w-14 text-right font-mono text-[10px] font-bold bg-white border border-slate-200 rounded px-1 outline-none focus:border-indigo-500"
          />
          {isPercent && <span className="text-[10px] text-slate-400">%</span>}
        </div>
      </div>
      <input 
        type="range" min={min} max={max} step={step} value={param.value}
        onChange={(e) => onUpdate({ value: Number(e.target.value) })}
        className={`w-full h-1 bg-slate-200 rounded-full appearance-none accent-${color}-600 cursor-pointer`}
      />
    </div>
  );

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 font-sans pb-10">
      {/* 顶部 HUD */}
      <div className="sticky top-0 z-50 bg-slate-900 text-white shadow-xl border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 py-4 flex flex-col md:flex-row items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="bg-indigo-600 p-2 rounded-lg"><Calculator size={20} /></div>
            <div>
              <h1 className="text-lg font-black tracking-tight uppercase italic leading-none">Dugong <span className="text-indigo-400">GMV Vision</span></h1>
              <span className="text-[9px] font-mono text-slate-500 block mt-1 tracking-[0.2em]">PERSISTENT MILESTONE V10.0</span>
            </div>
          </div>
          <div className="flex items-center gap-10">
            <div className="text-right">
              <span className="block text-[9px] text-slate-400 font-black tracking-widest uppercase">全盘成交总额</span>
              <span className="text-2xl font-black text-white tabular-nums">¥{(results.gmv / 10000).toFixed(1)}w</span>
            </div>
            <div className="text-right border-l border-white/10 pl-10">
              <span className="block text-[9px] text-slate-400 font-black tracking-widest uppercase">ROI 效率</span>
              <span className={`text-2xl font-black tabular-nums leading-none ${results.roi >= 3 ? 'text-emerald-400' : 'text-rose-400'}`}>
                {results.roi.toFixed(2)}
              </span>
            </div>
            <button onClick={saveSnapshot} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 rounded-xl text-[10px] font-black uppercase tracking-widest flex items-center gap-2 transition-all active:scale-95 shadow-lg shadow-indigo-600/20">
              <Save size={14} /> 存档里程碑
            </button>
          </div>
        </div>
      </div>

      <main className="max-w-7xl mx-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-8 space-y-6">
          
          {/* 公式显性化 */}
          <section className="bg-white rounded-[2rem] p-6 border border-slate-200 shadow-sm overflow-hidden">
            <div className="flex items-center gap-2 mb-4 text-slate-400 px-2">
              <Info size={14} />
              <span className="text-[10px] font-black uppercase tracking-widest">核心演算公式：总成交额(GMV) = Σ [ 线索量ᵢ × 成交转化率ᵢ × 全局因子 × 独立因子ᵢ ] × 客单价(AOV)</span>
            </div>
            <div className="flex flex-wrap gap-2 px-2">
              {results.channels.map(c => (
                <div key={c.id} className="px-3 py-2 bg-slate-50 rounded-xl border border-slate-100 flex flex-col gap-1">
                  <span className="text-[9px] text-slate-400 font-bold uppercase">{c.name} 实测</span>
                  <span className="text-xs font-black text-slate-700">收入: ¥{(c.revenue/10000).toFixed(1)}w | ROI: {c.roi === Infinity ? '∞' : c.roi.toFixed(2)}</span>
                </div>
              ))}
            </div>
          </section>

          {/* 渠道矩阵 */}
          <section className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4 px-2">
              <h2 className="text-lg font-black flex items-center gap-3"><Target className="text-indigo-600" /> 渠道投放与独立影响因子</h2>
              <button onClick={() => setChannels([...channels, { id: `ch_${Date.now()}`, name: '新渠道', enabled: true, leads: {value: 100, isTarget: false}, cpl: {value: 50, isTarget: false}, saleCvr: {value: 0.02, isTarget: false}, factors: [] }])} className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl hover:bg-indigo-100 transition-all">
                + 新增渠道
              </button>
            </div>
            
            <div className="space-y-6">
              {channels.map((c) => {
                const channelRes = results.channels.find(rc => rc.id === c.id);
                return (
                  <div key={c.id} className={`p-6 rounded-[2rem] border transition-all ${c.enabled ? 'bg-white border-slate-100 shadow-lg shadow-slate-200/50' : 'bg-slate-50 opacity-40'}`}>
                    <div className="flex flex-col gap-5">
                      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-50 pb-4">
                        <div className="flex items-center gap-3">
                          <input type="checkbox" checked={c.enabled} onChange={(e) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, enabled: e.target.checked} : ch))} className="w-5 h-5 rounded-lg text-indigo-600" />
                          <input type="text" value={c.name} onChange={(e) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, name: e.target.value} : ch))} className="bg-transparent border-none p-0 font-black text-base text-slate-800 focus:ring-0 w-32" />
                        </div>
                        <div className="flex items-center gap-8">
                          <div className="text-right">
                            <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-widest">预估收入 (Revenue)</span>
                            <span className="text-lg font-black text-slate-800 tabular-nums">¥{channelRes?.revenue.toLocaleString()}</span>
                          </div>
                          <div className="text-right border-l border-slate-100 pl-8">
                            <span className="block text-[9px] text-slate-400 font-bold uppercase tracking-widest">渠道 ROI</span>
                            <span className={`text-xl font-black tabular-nums ${channelRes && channelRes.roi >= 3 ? 'text-emerald-500' : 'text-rose-400'}`}>
                              {channelRes?.roi === Infinity ? '∞' : channelRes?.roi.toFixed(2)}
                            </span>
                          </div>
                          <button onClick={() => setChannels(channels.filter(ch => ch.id !== c.id))} className="text-slate-200 hover:text-rose-500 transition-colors"><Trash2 size={16} /></button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                        <InputWithTarget label="线索数量" max={2000} param={c.leads} onUpdate={(u: any) => setChannels(channels.map(ch => ch.id === c.id ? { ...ch, leads: { ...ch.leads, ...u } } : ch))} />
                        <InputWithTarget label="线索单价 (CPL)" max={500} param={c.cpl} onUpdate={(u: any) => setChannels(channels.map(ch => ch.id === c.id ? { ...ch, cpl: { ...ch.cpl, ...u } } : ch))} />
                        <InputWithTarget label="成交转化率" max={0.15} step={0.001} isPercent={true} param={c.saleCvr} onUpdate={(u: any) => setChannels(channels.map(ch => ch.id === c.id ? { ...ch, saleCvr: { ...ch.saleCvr, ...u } } : ch))} />
                      </div>

                      {/* 渠道因素 */}
                      <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100">
                        <div className="flex justify-between items-center mb-3 px-1">
                          <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest flex items-center gap-1.5"><Zap size={12} className="text-amber-500" /> 渠道独立因素 (责任人 & 实现时间)</span>
                          <button onClick={() => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: [...ch.factors, { id: `cf_${Date.now()}`, name: '新独立因子', enabled: true, value: {value: 1.0, isTarget: false}, description: '', responsiblePerson: '', implementationDate: '' }]} : ch))} className="text-[10px] text-indigo-600 font-black">+ 增加因子</button>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          {c.factors.map(f => (
                            <div key={f.id} className="bg-white p-4 rounded-xl border border-slate-100 shadow-sm hover:border-indigo-100 transition-colors">
                              <div className="flex justify-between items-center mb-3">
                                <div className="flex items-center gap-2">
                                  <input type="checkbox" checked={f.enabled} onChange={(e) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: ch.factors.map(fa => fa.id === f.id ? {...fa, enabled: e.target.checked} : fa)} : ch))} className="w-3 h-3 rounded text-indigo-600" />
                                  <input type="text" value={f.name} onChange={(e) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: ch.factors.map(fa => fa.id === f.id ? {...fa, name: e.target.value} : fa)} : ch))} className="text-[10px] font-black border-none p-0 bg-transparent focus:ring-0 w-28" />
                                </div>
                                <button onClick={() => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: ch.factors.filter(fa => fa.id !== f.id)} : ch))} className="text-slate-200 hover:text-rose-500"><Trash2 size={14} /></button>
                              </div>
                              <div className="grid grid-cols-2 gap-2 mb-3">
                                <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                                  <User size={10} className="text-slate-400" />
                                  <input 
                                    type="text" placeholder="责任人" value={f.responsiblePerson || ''}
                                    onChange={(e) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: ch.factors.map(fa => fa.id === f.id ? {...fa, responsiblePerson: e.target.value} : fa)} : ch))}
                                    className="text-[9px] bg-transparent border-none p-0 focus:ring-0 w-full font-medium"
                                  />
                                </div>
                                <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                                  <Clock size={10} className="text-slate-400" />
                                  <input 
                                    type="date" value={f.implementationDate || ''}
                                    onChange={(e) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: ch.factors.map(fa => fa.id === f.id ? {...fa, implementationDate: e.target.value} : fa)} : ch))}
                                    className="text-[9px] bg-transparent border-none p-0 focus:ring-0 w-full font-medium"
                                  />
                                </div>
                              </div>
                              <InputWithTarget label="增益倍数" min={0.5} max={2.5} step={0.01} color="emerald" param={f.value} onUpdate={(u: any) => setChannels(channels.map(ch => ch.id === c.id ? {...ch, factors: ch.factors.map(fa => fa.id === f.id ? {...fa, value: {...fa.value, ...u}} : fa)} : ch))} />
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 全局设置 */}
          <section className="bg-white rounded-[2.5rem] p-8 border border-slate-200 shadow-sm space-y-8">
            <div className="flex justify-between items-center border-b border-slate-100 pb-4">
              <h2 className="text-lg font-black flex items-center gap-2"><RefreshCcw className="text-indigo-600" /> 全局影响因子与核算基准</h2>
              <button onClick={() => setGlobalFactors([...globalFactors, { id: `gf_${Date.now()}`, name: '新全局因子', enabled: true, value: {value: 1.0, isTarget: false}, description: '', responsiblePerson: '', implementationDate: '' }])} className="text-[10px] font-black text-indigo-600 bg-indigo-50 px-3 py-1.5 rounded-xl hover:bg-indigo-100 transition-all">+ 新增全局因子</button>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <div className="p-6 rounded-2xl bg-indigo-50/50 border border-indigo-100 flex flex-col justify-center">
                <InputWithTarget label="平均客单价 (AOV)" min={5000} max={500000} step={1000} param={aov} onUpdate={(u: any) => setAov({ ...aov, ...u })} />
              </div>

              {globalFactors.map(f => (
                <div key={f.id} className="p-5 rounded-2xl bg-white border border-slate-100 shadow-sm">
                  <div className="flex justify-between items-center mb-3">
                    <input type="text" value={f.name} onChange={(e) => setGlobalFactors(globalFactors.map(fa => fa.id === f.id ? {...fa, name: e.target.value} : fa))} className="text-[11px] font-black border-none p-0 focus:ring-0 w-32" />
                    <button onClick={() => setGlobalFactors(globalFactors.filter(fa => fa.id !== f.id))}><Trash2 size={14} className="text-slate-200 hover:text-rose-500" /></button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 mb-4">
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                      <User size={10} className="text-slate-400" />
                      <input 
                        type="text" placeholder="责任人" value={f.responsiblePerson || ''}
                        onChange={(e) => setGlobalFactors(globalFactors.map(fa => fa.id === f.id ? {...fa, responsiblePerson: e.target.value} : fa))}
                        className="text-[9px] bg-transparent border-none p-0 focus:ring-0 w-full"
                      />
                    </div>
                    <div className="flex items-center gap-1.5 bg-slate-50 px-2 py-1 rounded-lg border border-slate-100">
                      <Clock size={10} className="text-slate-400" />
                      <input 
                        type="date" value={f.implementationDate || ''}
                        onChange={(e) => setGlobalFactors(globalFactors.map(fa => fa.id === f.id ? {...fa, implementationDate: e.target.value} : fa))}
                        className="text-[9px] bg-transparent border-none p-0 focus:ring-0 w-full"
                      />
                    </div>
                  </div>
                  <InputWithTarget label="增益倍率" min={0.5} max={3} step={0.01} param={f.value} onUpdate={(u: any) => setGlobalFactors(globalFactors.map(fa => fa.id === f.id ? { ...fa, value: { ...fa.value, ...u } } : fa))} />
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* 右侧：版本管理 */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-slate-900 text-white p-8 rounded-[2.5rem] shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 p-4 opacity-10 pointer-events-none rotate-12"><TrendingUp size={160} /></div>
            <h3 className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 mb-8 border-b border-white/5 pb-4">实时演算动态面板</h3>
            <div className="space-y-6 relative z-10">
              <div className="flex justify-between items-baseline">
                <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">线索总量</span>
                <span className="text-3xl font-black text-indigo-400 tabular-nums">{results.totalLeads.toFixed(0)}</span>
              </div>
              <div className="flex justify-between items-baseline">
                <span className="text-slate-400 text-xs font-bold uppercase tracking-wider">综合 ROI</span>
                <span className={`text-6xl font-black tabular-nums tracking-tighter ${results.roi >= 3 ? 'text-emerald-400' : 'text-rose-400'}`}>
                  {results.roi.toFixed(2)}
                </span>
              </div>
              <div className="pt-8 border-t border-white/5 space-y-2">
                <div className="text-slate-500 text-[10px] font-black uppercase tracking-widest">预估全盘 GMV</div>
                <div className="text-5xl font-black text-white tabular-nums tracking-tight">¥{(results.gmv / 10000).toFixed(1)}w</div>
              </div>
              <button onClick={saveSnapshot} className="w-full mt-4 flex items-center justify-center gap-2 py-4 bg-indigo-600 hover:bg-indigo-500 rounded-2xl text-xs font-black shadow-xl shadow-indigo-600/10 transition-all active:scale-95">
                <Save size={18} /> 生成里程碑存档
              </button>
            </div>
          </section>

          {/* 历史版本 */}
          <section className="bg-white rounded-[2rem] p-8 border border-slate-200 shadow-sm space-y-6">
            <div className="flex items-center justify-between border-b border-slate-50 pb-4 px-1">
              <h3 className="font-black text-sm flex items-center gap-2 tracking-wider uppercase"><History size={20} className="text-indigo-600" /> 历史存证与回滚</h3>
              <span className="text-[9px] text-slate-400 font-bold">存档: {history.length}</span>
            </div>
            
            <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2 custom-scrollbar">
              {history.length === 0 ? (
                <div className="text-center py-12 text-slate-300 italic text-xs">暂无重要演算版本。</div>
              ) : (
                history.map((h: any) => (
                  <div key={h.id} className="group p-5 bg-slate-50 rounded-2xl border border-slate-100 hover:border-indigo-300 transition-all shadow-sm">
                    <div className="flex justify-between items-start mb-3">
                      <div className="flex-1">
                        {editingHistoryId === h.id ? (
                          <div className="flex items-center gap-2">
                            <input 
                              autoFocus
                              type="text" 
                              value={tempLabel} 
                              onChange={(e) => setTempLabel(e.target.value)}
                              onBlur={() => renameHistory(h.id, tempLabel)}
                              onKeyDown={(e) => e.key === 'Enter' && renameHistory(h.id, tempLabel)}
                              className="text-xs font-black bg-white border border-indigo-200 rounded px-2 py-1 focus:ring-1 focus:ring-indigo-400 outline-none w-full"
                            />
                            <button onClick={() => renameHistory(h.id, tempLabel)} className="text-emerald-500"><Check size={14} /></button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-black text-slate-800 leading-tight block">{h.label}</span>
                            <button 
                              onClick={() => { setEditingHistoryId(h.id); setTempLabel(h.label); }}
                              className="opacity-0 group-hover:opacity-100 transition-opacity text-slate-400 hover:text-indigo-600"
                            >
                              <Edit3 size={12} />
                            </button>
                          </div>
                        )}
                        <span className="text-[9px] font-mono text-slate-400 mt-1 block">{h.timestamp}</span>
                      </div>
                      <div className="flex gap-1.5 opacity-0 group-hover:opacity-100 transition-all shrink-0">
                        <button onClick={() => restoreVersion(h)} className="p-2 bg-white text-indigo-600 rounded-xl shadow-sm hover:bg-indigo-50 border border-slate-100" title="恢复版本"><RotateCcw size={12} /></button>
                        <button onClick={() => setHistory(history.filter(v => v.id !== h.id))} className="p-2 bg-white text-rose-500 rounded-xl shadow-sm hover:bg-rose-50 border border-slate-100"><Trash2 size={12} /></button>
                      </div>
                    </div>
                    <div className="flex justify-between items-end pt-2 border-t border-slate-100/50">
                      <div className="space-y-1">
                        <div className="text-[11px] font-black text-slate-700 tracking-tight">GMV: ¥{(h.metrics.gmv/10000).toFixed(1)}w</div>
                        <div className="text-[9px] text-slate-400 font-bold">ROI: {h.metrics.roi.toFixed(2)} | 线索: {h.metrics.totalLeads.toFixed(0)}</div>
                      </div>
                      <span className={`text-[8px] font-black px-2 py-1 rounded-lg ${h.metrics.roi >= 3 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'}`}>
                        {h.metrics.roi >= 3 ? '理想' : '待提升'}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
            {history.length > 0 && (
              <button 
                onClick={() => { if(window.confirm('清空所有历史记录？')) setHistory([]); }}
                className="w-full text-[9px] text-slate-300 hover:text-rose-500 font-bold uppercase py-2 transition-colors"
              >
                清空版本库
              </button>
            )}
          </section>

          <section className="bg-white rounded-[2rem] p-6 border border-slate-200 shadow-sm">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-6 px-2">收入贡献度排行分布</h3>
            <div className="h-44">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={results.channels.filter(c => c.revenue > 0)}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" fontSize={8} axisLine={false} tickLine={false} fontBold="900" />
                  <YAxis fontSize={8} axisLine={false} tickLine={false} hide />
                  <Tooltip cursor={{fill: '#f8fafc'}} contentStyle={{fontSize: '10px', borderRadius: '16px', border: 'none', boxShadow: '0 10px 15px -3px rgb(0 0 0 / 0.1)'}} />
                  <Bar dataKey="revenue" name="产出收入" radius={[8, 8, 0, 0]}>
                    {results.channels.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={index % 2 === 0 ? '#6366f1' : '#10b981'} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
};

export default App;
