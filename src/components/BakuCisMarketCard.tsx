import React, { useMemo, useState } from 'react';
import { Building2, Calendar, Globe, TrendingUp } from 'lucide-react';
import type { UiLanguage } from '../types.ts';

type HubCity = 'baku' | 'tbilisi' | 'almaty' | 'remote';
type SectorKey = 'all' | 'fintech' | 'telecom' | 'energy' | 'tech';

interface BenchmarkRow {
  sector: Exclude<SectorKey, 'all'>;
  role: string;
  junior: Record<HubCity, string>;
  mid: Record<HubCity, string>;
  senior: Record<HubCity, string>;
  hiringPeak: Record<UiLanguage, string>;
  employers: string[];
  interviewLoop: Record<UiLanguage, string>;
  hotSkills: string[];
}

const ROWS: BenchmarkRow[] = [
  {
    sector: 'fintech',
    role: 'Product Manager',
    junior: { baku: '1,600–2,300 AZN', tbilisi: '$1,100–$1,600', almaty: '$1,000–$1,500', remote: '$1,500–$2,300' },
    mid: { baku: '2,800–4,200 AZN', tbilisi: '$2,000–$3,000', almaty: '$1,900–$2,900', remote: '$2,600–$3,900' },
    senior: { baku: '4,500–6,800 AZN', tbilisi: '$3,300–$4,900', almaty: '$3,200–$4,800', remote: '$4,200–$6,200' },
    hiringPeak: {
      az: 'Fevral–May · Sentyabr–Noyabr',
      ru: 'Февраль–май · Сентябрь–ноябрь',
      en: 'Feb–May · Sep–Nov',
    },
    employers: ['PASHA Bank', 'Kapital Bank / Birbank', 'ABB', 'Kaspi', 'TBC'],
    interviewLoop: {
      az: 'HR ekran -> Məhsul keysi -> Direktor görüşü (3 mərhələ)',
      ru: 'HR-скрининг -> Продуктовый кейс -> Интервью с директором (3 этапа)',
      en: 'HR screen -> Product case -> Director loop (3 rounds)',
    },
    hotSkills: ['SQL', 'Funnels & Retention', 'P&L Modeling', 'Fintech Compliance'],
  },
  {
    sector: 'fintech',
    role: 'Backend Engineer (Java / Go / .NET)',
    junior: { baku: '1,500–2,200 AZN', tbilisi: '$1,200–$1,800', almaty: '$1,100–$1,700', remote: '$1,600–$2,400' },
    mid: { baku: '2,800–4,400 AZN', tbilisi: '$2,400–$3,600', almaty: '$2,200–$3,400', remote: '$3,000–$4,500' },
    senior: { baku: '4,800–7,500 AZN', tbilisi: '$3,900–$5,800', almaty: '$3,600–$5,400', remote: '$4,800–$7,200' },
    hiringPeak: {
      az: 'İlboyu aktiv (xüsusən Q1 və Q3)',
      ru: 'Активный наём круглый год (пики Q1 и Q3)',
      en: 'Year-round active (Q1 & Q3 peaks)',
    },
    employers: ['ABB Tech', 'Kapital Bank', 'PASHA Technology', 'Freedom Holding'],
    interviewLoop: {
      az: 'Texniki test -> Live coding & System Design -> Team Lead',
      ru: 'Техническое задание -> Live coding & System Design -> Team Lead',
      en: 'Tech screen -> Live coding & System Design -> Team Lead',
    },
    hotSkills: ['Microservices', 'PostgreSQL', 'Kafka', 'Kubernetes'],
  },
  {
    sector: 'telecom',
    role: 'Data Analyst / BI',
    junior: { baku: '1,200–1,800 AZN', tbilisi: '$900–$1,400', almaty: '$900–$1,350', remote: '$1,200–$1,900' },
    mid: { baku: '2,200–3,300 AZN', tbilisi: '$1,700–$2,500', almaty: '$1,600–$2,400', remote: '$2,200–$3,300' },
    senior: { baku: '3,600–5,200 AZN', tbilisi: '$2,800–$4,000', almaty: '$2,600–$3,800', remote: '$3,500–$5,000' },
    hiringPeak: {
      az: 'Mart–İyun · Oktyabr',
      ru: 'Март–июнь · Октябрь',
      en: 'Mar–Jun · Oct',
    },
    employers: ['Azercell', 'Bakcell', 'Azerconnect', 'Beeline CIS'],
    interviewLoop: {
      az: 'SQL testi -> Biznes кейsi -> Şöbə rəhbəri',
      ru: 'SQL-тест -> Бизнес-кейс -> Руководитель отдела',
      en: 'SQL test -> Business case -> Hiring manager',
    },
    hotSkills: ['SQL', 'Power BI', 'Python', 'A/B Testing'],
  },
  {
    sector: 'energy',
    role: 'Project Engineer / Manager',
    junior: { baku: '1,800–2,600 AZN', tbilisi: '$1,100–$1,600', almaty: '$1,200–$1,800', remote: '$1,800–$2,600' },
    mid: { baku: '3,200–5,000 AZN', tbilisi: '$2,000–$3,000', almaty: '$2,200–$3,400', remote: '$2,800–$4,200' },
    senior: { baku: '5,500–8,500 AZN', tbilisi: '$3,200–$4,800', almaty: '$3,800–$5,600', remote: '$4,500–$6,800' },
    hiringPeak: {
      az: 'Yanvar–Aprel · Sentyabr',
      ru: 'Январь–апрель · Сентябрь',
      en: 'Jan–Apr · Sep',
    },
    employers: ['SOCAR', 'bp Azerbaijan', 'Halliburton', 'Tengizchevroil'],
    interviewLoop: {
      az: 'HR ekran -> Texniki komitə -> HSE və liderlik görüşü',
      ru: 'HR-скрининг -> Технический комитет -> HSE и интервью с руководителем',
      en: 'HR screen -> Technical panel -> HSE & leadership interview',
    },
    hotSkills: ['Primavera P6', 'PMP', 'Cost Control', 'HSE Standards'],
  },
  {
    sector: 'tech',
    role: 'Frontend / Full-Stack (React + TS)',
    junior: { baku: '1,400–2,000 AZN', tbilisi: '$1,100–$1,700', almaty: '$1,000–$1,600', remote: '$1,500–$2,300' },
    mid: { baku: '2,600–4,100 AZN', tbilisi: '$2,200–$3,300', almaty: '$2,000–$3,100', remote: '$2,800–$4,200' },
    senior: { baku: '4,400–6,800 AZN', tbilisi: '$3,600–$5,400', almaty: '$3,400–$5,000', remote: '$4,600–$6,800' },
    hiringPeak: {
      az: 'Fevral–İyun · Sentyabr–Dekabr',
      ru: 'Февраль–июнь · Сентябрь–декабрь',
      en: 'Feb–Jun · Sep–Dec',
    },
    employers: ['Trendyol Tech', 'Umico', 'EPAM', 'Yandex', 'Wolt'],
    interviewLoop: {
      az: 'Kod tapşırığı -> Arxitektura & UI review -> Məhsul görüşü',
      ru: 'Практическая задача -> Ревью архитектуры и UI -> Встреча с продуктом',
      en: 'Practical task -> Architecture & UI review -> Product fit',
    },
    hotSkills: ['React / Next.js', 'TypeScript', 'Node.js', 'Performance'],
  },
];

const COPY: Record<
  UiLanguage,
  {
    title: string;
    subtitle: string;
    cityLabels: Record<HubCity, string>;
    sectorLabels: Record<SectorKey, string>;
    colRole: string;
    colJunior: string;
    colMid: string;
    colSenior: string;
    peakLabel: string;
    loopLabel: string;
    employersLabel: string;
    skillsLabel: string;
    note: string;
  }
> = {
  az: {
    title: 'Bakı və MDB əmək bazarı bələdçisi',
    subtitle: 'Şəhər və sektor üzrə aylıq net maaş aralığı, əsas işəgötürənlər və müsahibə prosesi.',
    cityLabels: { baku: 'Bakı (AZN net)', tbilisi: 'Tbilisi (USD)', almaty: 'Almatı (USD)', remote: 'Uzaqdan MDB/Aİ' },
    sectorLabels: { all: 'Bütün sektorlar', fintech: 'Fintech', telecom: 'Telekom', energy: 'Enerji', tech: 'IT və Məhsul' },
    colRole: 'Rol',
    colJunior: 'Junior',
    colMid: 'Middle',
    colSenior: 'Senior',
    peakLabel: 'İşə qəbul piki',
    loopLabel: 'Müsahibə mərhələləri',
    employersLabel: 'Aktiv işəgötürənlər',
    skillsLabel: 'Tələb olunan bacarıqlar',
    note: 'Göstəricilər regional bazar orientirləridir və şirkət miqyasından, dil biliklərindən asılı olaraq dəyişir.',
  },
  ru: {
    title: 'Аналитика рынка Баку и СНГ',
    subtitle: 'Ежемесячные вилки net по городам и секторам, активные работодатели и этапы отбора.',
    cityLabels: { baku: 'Баку (AZN net)', tbilisi: 'Тбилиси (USD)', almaty: 'Алматы (USD)', remote: 'Удалённо СНГ/ЕС' },
    sectorLabels: { all: 'Все сектора', fintech: 'Финтех', telecom: 'Телеком', energy: 'Энергетика', tech: 'IT и продукт' },
    colRole: 'Роль',
    colJunior: 'Junior',
    colMid: 'Middle',
    colSenior: 'Senior',
    peakLabel: 'Пики найма',
    loopLabel: 'Этапы интервью',
    employersLabel: 'Активные работодатели',
    skillsLabel: 'Ключевые навыки',
    note: 'Данные являются рыночными ориентирами и зависят от масштаба компании и уровня английского.',
  },
  en: {
    title: 'Baku & CIS Market Intelligence',
    subtitle: 'Monthly net compensation benchmarks, active regional employers, and typical interview loops by hub.',
    cityLabels: { baku: 'Baku (AZN net)', tbilisi: 'Tbilisi (USD)', almaty: 'Almaty (USD)', remote: 'Remote CIS/EU' },
    sectorLabels: { all: 'All Sectors', fintech: 'Fintech', telecom: 'Telecom', energy: 'Energy', tech: 'Tech & Product' },
    colRole: 'Role',
    colJunior: 'Junior',
    colMid: 'Middle',
    colSenior: 'Senior',
    peakLabel: 'Hiring Peaks',
    loopLabel: 'Interview Loop',
    employersLabel: 'Active Employers',
    skillsLabel: 'High-Demand Skills',
    note: 'Benchmarks represent typical regional market ranges and vary by company tier and English fluency.',
  },
};

export const BakuCisMarketCard: React.FC<{ uiLang: UiLanguage }> = ({ uiLang }) => {
  const c = COPY[uiLang];
  const [city, setCity] = useState<HubCity>('baku');
  const [sector, setSector] = useState<SectorKey>('all');
  const [selectedRole, setSelectedRole] = useState<string>(ROWS[0].role);

  const filtered = useMemo(
    () => (sector === 'all' ? ROWS : ROWS.filter((r) => r.sector === sector)),
    [sector]
  );

  const activeRow =
    filtered.find((r) => r.role === selectedRole) || filtered[0] || ROWS[0];

  return (
    <section
      id="baku-cis-market-card"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg p-5 sm:p-6 space-y-5 no-print"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-teal-700 dark:text-teal-300">
            <Globe className="w-3.5 h-3.5" />
            <span>{c.title}</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400">
            {c.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800 rounded-md self-start lg:self-auto">
          {(['baku', 'tbilisi', 'almaty', 'remote'] as HubCity[]).map((hub) => (
            <button
              key={hub}
              type="button"
              onClick={() => setCity(hub)}
              className={`px-2.5 py-1.5 text-xs font-semibold rounded transition-colors whitespace-nowrap ${
                city === hub
                  ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              {c.cityLabels[hub]}
            </button>
          ))}
        </div>
      </div>

      {/* Sector Filters */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
        {(['all', 'fintech', 'telecom', 'energy', 'tech'] as SectorKey[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setSector(key)}
            className={`px-3 py-1 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
              sector === key
                ? 'border-teal-700 bg-teal-50 text-teal-900 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-200'
                : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
            }`}
          >
            {c.sectorLabels[key]}
          </button>
        ))}
      </div>

      {/* Benchmark Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse text-xs sm:text-sm">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 dark:text-slate-400">
              <th className="py-2 pr-4">{c.colRole}</th>
              <th className="py-2 px-3">{c.colJunior}</th>
              <th className="py-2 px-3">{c.colMid}</th>
              <th className="py-2 pl-3">{c.colSenior}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {filtered.map((row) => {
              const isSelected = row.role === activeRow.role;
              return (
                <tr
                  key={row.role}
                  onClick={() => setSelectedRole(row.role)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-teal-50/70 dark:bg-teal-950/30'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <td className="py-3 pr-4 font-semibold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                    {row.role}
                    <span className="ml-2 font-normal text-[11px] text-slate-500 dark:text-slate-400">
                      {c.sectorLabels[row.sector]}
                    </span>
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-700 dark:text-slate-300 whitespace-nowrap">
                    {row.junior[city]}
                  </td>
                  <td className="py-3 px-3 font-mono tabular-nums text-slate-900 dark:text-slate-100 font-medium whitespace-nowrap">
                    {row.mid[city]}
                  </td>
                  <td className="py-3 pl-3 font-mono tabular-nums font-semibold text-teal-800 dark:text-teal-300 whitespace-nowrap">
                    {row.senior[city]}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Selected Role Playbook Detail */}
      <div className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <Calendar className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{c.peakLabel}</span>
          </div>
          <p className="text-slate-600 dark:text-slate-400">{activeRow.hiringPeak[uiLang]}</p>
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <TrendingUp className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{c.loopLabel}</span>
          </div>
          <p className="text-slate-600 dark:text-slate-400">{activeRow.interviewLoop[uiLang]}</p>
        </div>

        <div className="space-y-1">
          <div className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-slate-100">
            <Building2 className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400" />
            <span>{c.employersLabel}</span>
          </div>
          <p className="text-slate-600 dark:text-slate-400">
            {activeRow.employers.join(' · ')}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
        <span>
          <strong className="font-semibold text-slate-700 dark:text-slate-300">
            {c.skillsLabel}:
          </strong>{' '}
          {activeRow.hotSkills.join(' · ')}
        </span>
        <span>{c.note}</span>
      </div>
    </section>
  );
};
