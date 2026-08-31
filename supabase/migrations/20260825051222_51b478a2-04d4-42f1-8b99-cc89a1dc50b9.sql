CREATE TABLE public.documents (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  code text NOT NULL,
  title text NOT NULL,
  issuer text NOT NULL DEFAULT 'DGMS',
  category text NOT NULL,
  issued_on date NOT NULL,
  summary text NOT NULL,
  keywords text[] NOT NULL DEFAULT '{}',
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT ON public.documents TO anon;
GRANT SELECT ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;

ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY "documents are readable by everyone"
  ON public.documents FOR SELECT USING (true);

INSERT INTO public.documents (code, title, category, issued_on, summary, keywords) VALUES
(
  'DGMS Circular (Tech) 03 of 2019',
  'Ventilation standards and gas monitoring in underground coal mines',
  'Safety',
  '2019-05-14',
  'Restates the minimum ventilation duty for underground districts: at least 6 cubic metres of air per minute per person employed on the largest shift, and 2.5 cubic metres per minute per tonne of daily output. Air velocity in a working district must not fall below 0.3 m/s at the last open crosscut. Methane concentration in the general body of return air must stay below 0.75 per cent; work must stop and the district be withdrawn at 1.25 per cent. Ventilation surveys are to be carried out at least once a quarter with results entered in the statutory ventilation register, and every methanometer and multi-gas detector must carry a valid calibration record not older than one month. Self-rescuers must be issued to every person entering the mine and stored in the return airway rescue stations.',
  ARRAY['ventilation','air','methane','gas','airflow','underground','self-rescuer','calibration','crosscut','velocity','safety','ventilation register']
),
(
  'DGMS Circular (Tech) 07 of 2021',
  'Systematic support rules and strata control in development galleries',
  'Safety',
  '2021-08-02',
  'Requires every underground mine to maintain approved Systematic Support Rules displayed at the pit top and at each district. Roof support must be set within the prescribed distance of the face, and no gallery may be left unsupported beyond the maximum span stated in the approved rules. Strata monitoring instruments must be installed in each development district and readings logged per shift. Any observed roof convergence, tension crack or prop failure is to be reported to the manager immediately and recorded in the strata control register. Overwide galleries and missing props are treated as serious contraventions attracting prohibitory action.',
  ARRAY['support','props','roof','strata','gallery','development','convergence','span','safety','underground']
),
(
  'DGMS Circular (Tech) 02 of 2020',
  'Dust suppression and ambient air quality at opencast projects',
  'Environment',
  '2020-03-11',
  'Directs opencast projects to run dust suppression on all haul roads, coal handling plants and despatch routes during working hours, with fixed sprinkler systems on permanent roads and mobile water tankers elsewhere. Requires continuous ambient air quality monitoring stations at the project boundary and at the nearest habitation, with PM10 and PM2.5 readings recorded and reviewed monthly against consent limits. Drills must be fitted with dust extraction or wet drilling arrangements. Non-functional sprinklers, exceedances at the village boundary, and unpaved active haul roads must be reported in the monthly environmental return with corrective timelines.',
  ARRAY['dust','environment','air quality','pm10','pm2.5','sprinkler','haul road','suppression','opencast','emission','habitation']
),
(
  'DGMS Circular (Genl) 04 of 2018',
  'Safety, training and welfare obligations for contractor workers',
  'Labour',
  '2018-11-27',
  'Places responsibility for contractor workers squarely on the mine owner, agent and manager. Every contractor worker must be registered in the contractor workforce register with a photo identity card, must complete initial and refresher vocational training before deployment, and must not be engaged beyond the statutory shift hours. Wage registers, attendance records and training certificates for contract crews must be available at the mine for inspection. Rest shelters, drinking water and first-aid arrangements must be provided at the working place. A contractor debarred at one mine for a safety contravention is to be reported to the regional office so that the same agency is not deployed elsewhere without review.',
  ARRAY['contractor','labour','worker','training','wage','shift hours','welfare','debarred','blacklist','first aid','identity card','register']
),
(
  'DGMS Circular (Tech) 05 of 2022',
  'Dump and highwall slope stability at opencast mines, with monsoon precautions',
  'Safety',
  '2022-06-09',
  'Requires an approved slope stability study for benches and overburden dumps exceeding the prescribed height, with slope monitoring instrumentation and per-shift visual inspection of highwalls and dump edges. Haul road berms must be at least half the wheel height of the largest vehicle in use. Before and during the monsoon, additional inspections of dumps, benches, water courses and pumping arrangements are mandatory, drainage must be cleared, and working must be suspended in any area showing cracking, seepage or slumping until the area is certified safe. Monsoon preparedness reports are to be submitted before the onset of the rains.',
  ARRAY['slope','highwall','dump','stability','berm','monsoon','rain','drainage','bench','opencast','safety','seepage']
),
(
  'DGMS Circular (Genl) 01 of 2023',
  'Quarterly statutory returns, notice of accidents and production reporting',
  'Production',
  '2023-01-19',
  'Consolidates reporting obligations: quarterly returns covering employment, production, accidents and dangerous occurrences are to be submitted to the regional office within thirty days of the quarter end, signed by the manager and countersigned by the agent. Production must remain within the capacity approved in the mining plan and environmental clearance, and any deviation in bench height or configuration from the approved plan is to be reported. Weighbridges and loading points must hold current calibration certificates and CCTV coverage. Reportable accidents require immediate notice, and pending contraventions from earlier inspections must be listed with their compliance status in each return.',
  ARRAY['return','quarterly','production','reporting','statutory','accident','weighbridge','mining plan','capacity','deviation','compliance status']
);