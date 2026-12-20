// /world 첫 화면의 주제 카드. 한국 순위 숫자는 화면을 만들 때 자료에서 계산하고, 여기에는 제목·설명·도구 설정만 둔다.
export type Tool = "race" | "bump" | "motion" | "compare";
export interface Topic { tool: Tool; ind: string; title: string; desc: string; tag: "econ" | "pop" | "life" | "green"; isos?: string; top?: number; region?: string; order?: "asc"; }
const K5 = "410,392,156,840,276"; // 한국·일본·중국·미국·독일
const K6 = "410,392,156,840,276,826"; // + 영국
export const TOPICS: Topic[] = [
  { tool: "race", ind: "ny_gdp_mktp_cd", title: "경제 규모 순위 경주", desc: "GDP 총액 상위 10개국이 해마다 어떻게 바뀌는지 막대 경주로 봅니다.", tag: "econ", top: 10 },
  { tool: "race", ind: "ny_gdp_pcap_cd", title: "1인당 GDP 상위국", desc: "인구 100만 명 이상 나라 중 1인당 GDP가 큰 나라의 변화입니다.", tag: "econ", top: 10 },
  { tool: "bump", ind: "ny_gdp_pcap_pp_cd", title: "1인당 소득, 한국의 순위 변화", desc: "구매력 기준 1인당 GDP로 한국·일본·중국·미국·독일의 순위가 어떻게 달라졌는지 선으로 봅니다.", tag: "econ", isos: K5 },
  { tool: "compare", ind: "ny_gdp_pcap_cd", title: "한·일·중·미·독·영 소득 비교", desc: "1인당 GDP를 나란히 놓고 각 나라의 세계 순위를 함께 봅니다.", tag: "econ", isos: K6 },
  { tool: "motion", ind: "ny_gdp_pcap_cd", title: "아시아 1인당 GDP 지도", desc: "아시아 나라들의 색이 해마다 어떻게 바뀌는지 지도로 봅니다.", tag: "econ", region: "asia" },
  { tool: "race", ind: "tx_val_mrch_cd_wt", title: "상품 수출 많은 나라", desc: "상품 수출액 상위 10개국의 순위 경주입니다.", tag: "econ", top: 10 },
  { tool: "race", ind: "st_int_arvl", title: "외국인이 많이 찾는 나라", desc: "외래 관광객 수 상위 10개국의 변화입니다.", tag: "econ", top: 10 },
  { tool: "compare", ind: "sl_uem_totl_zs", title: "실업률 비교", desc: "한국·일본·중국·미국·독일·영국의 실업률과 세계 순위입니다.", tag: "econ", isos: K6 },
  { tool: "bump", ind: "sp_dyn_tfrt_in", title: "합계출산율, 주요국 순위 변화", desc: "한국·일본·중국·미국·독일의 출산율 순위가 어떻게 바뀌었는지 선으로 봅니다.", tag: "pop", isos: K5 },
  { tool: "race", ind: "sp_dyn_tfrt_in", title: "출산율이 가장 낮은 나라 TOP 10", desc: "합계출산율이 낮은 나라 10곳이 해마다 어떻게 바뀌는지 봅니다. 값이 작은 순서입니다.", tag: "pop", top: 10, order: "asc" },
  { tool: "motion", ind: "sp_dyn_tfrt_in", title: "세계 출산율 지도", desc: "나라별 합계출산율의 변화를 지도 색으로 봅니다.", tag: "pop" },
  { tool: "race", ind: "sp_pop_65up_to_zs", title: "고령 인구 비중이 큰 나라", desc: "65세 이상 인구 비중이 큰 나라 12곳의 변화입니다.", tag: "pop", top: 12 },
  { tool: "bump", ind: "sp_pop_65up_to_zs", title: "고령화, 한국의 순위 변화", desc: "65세 이상 인구 비중에서 한국과 주요국의 순위가 어떻게 달라졌는지 봅니다.", tag: "pop", isos: K5 },
  { tool: "race", ind: "sp_pop_totl", title: "인구 많은 나라 순위 경주", desc: "총인구 상위 10개국의 변화입니다.", tag: "pop", top: 10 },
  { tool: "race", ind: "en_pop_dnst", title: "인구밀도가 높은 나라", desc: "인구 100만 명 이상 나라 중 1㎢에 가장 많은 사람이 사는 나라입니다.", tag: "pop", top: 12 },
  { tool: "motion", ind: "sp_urb_totl_in_zs", title: "도시에 사는 사람 비율", desc: "도시 인구 비율의 세계 변화를 지도로 봅니다.", tag: "pop" },
  { tool: "motion", ind: "sp_dyn_le00_in", title: "기대수명 지도", desc: "나라별 기대수명이 해마다 어떻게 늘었는지 지도로 봅니다.", tag: "life" },
  { tool: "compare", ind: "sp_dyn_le00_in", title: "기대수명 비교", desc: "한국·일본·중국·미국·독일·영국의 기대수명과 세계 순위입니다.", tag: "life", isos: K6 },
  { tool: "race", ind: "sh_xpd_chex_pc_cd", title: "의료비를 많이 쓰는 나라", desc: "1인당 보건 지출이 큰 나라의 변화입니다.", tag: "life", top: 10 },
  { tool: "compare", ind: "sh_med_phys_zs", title: "의사 수 비교", desc: "인구 1,000명당 의사 수를 나라끼리 비교합니다.", tag: "life", isos: K6 },
  { tool: "compare", ind: "se_ter_enrr", title: "대학 진학 비교", desc: "고등교육 총취학률을 나라끼리 비교합니다.", tag: "life", isos: K6 },
  { tool: "race", ind: "hdi", title: "인간개발지수 상위국", desc: "UNDP 인간개발지수가 높은 10개국의 변화입니다.", tag: "life", top: 10 },
  { tool: "motion", ind: "hdi", title: "인간개발지수 지도", desc: "1990년부터 지금까지 나라별 색이 어떻게 바뀌었는지 봅니다.", tag: "life" },
  { tool: "motion", ind: "it_net_user_zs", title: "인터넷 이용자 비율 지도", desc: "인터넷을 쓰는 사람의 비율이 세계에서 어떻게 퍼졌는지 봅니다.", tag: "green" },
  { tool: "race", ind: "it_net_bbnd_p2", title: "초고속 인터넷 가입 상위국", desc: "100명당 초고속 인터넷 가입 건수가 많은 나라의 변화입니다.", tag: "green", top: 10 },
  { tool: "race", ind: "en_ghg_co2_mt_ce_ar5", title: "이산화탄소 많이 내는 나라", desc: "이산화탄소 배출량 상위 10개국의 변화입니다.", tag: "green", top: 10 },
  { tool: "race", ind: "en_ghg_co2_pc_ce_ar5", title: "1인당 이산화탄소 배출 상위국", desc: "인구 100만 명 이상 나라 중 1인당 배출량이 큰 나라입니다.", tag: "green", top: 12 },
  { tool: "compare", ind: "eg_fec_rnew_zs", title: "재생에너지 비중 비교", desc: "최종 에너지 소비 중 재생에너지 비중을 나라끼리 비교합니다.", tag: "green", isos: K6 },
  { tool: "race", ind: "ms_mil_xpnd_gd_zs", title: "국방비 비중이 큰 나라", desc: "GDP 대비 군사비 지출이 큰 나라의 변화입니다.", tag: "green", top: 10 },
  { tool: "compare", ind: "sg_gen_parl_zs", title: "여성 국회의원 비율 비교", desc: "국회 의석 중 여성 비율을 나라끼리 비교합니다.", tag: "life", isos: K6 },
];
