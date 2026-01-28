
export interface Parameter {
  value: number;
  isTarget: boolean;
}

export interface FactorConfig {
  id: string;
  name: string;
  enabled: boolean;
  value: Parameter;
  description: string;
  responsiblePerson?: string; // 责任人
  implementationDate?: string; // 实现时间
}

export interface ChannelConfig {
  id: string;
  name: string;
  enabled: boolean;
  leads: Parameter;    // 线索数量
  cpl: Parameter;      // 单线索成本
  saleCvr: Parameter;  // 成交转化率
  factors: FactorConfig[]; // 渠道级独立影响因子
}

export interface ModelResult {
  channels: {
    id: string;
    name: string;
    cost: number;
    leads: number;
    sales: number;
    revenue: number; // 渠道独立收入
    roi: number;     // 渠道独立 ROI
    channelLinkage: number; // 渠道级独立因子乘积
  }[];
  totalLeads: number;
  totalCost: number;
  totalSales: number;
  gmv: number;
  roi: number; // 综合 ROI
  healthStatus: 'Critical' | 'Warning' | 'Healthy';
  globalLinkageFactor: number;
}
