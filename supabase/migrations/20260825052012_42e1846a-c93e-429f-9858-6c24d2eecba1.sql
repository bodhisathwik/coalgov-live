-- Replace prototype tables with the full model
DROP TABLE IF EXISTS public.alerts CASCADE;
DROP TABLE IF EXISTS public.audit_log CASCADE;
DROP TABLE IF EXISTS public.reports CASCADE;
DROP TABLE IF EXISTS public.mines CASCADE;

CREATE TABLE public.mines (
  id text PRIMARY KEY,
  name text NOT NULL,
  state text NOT NULL,
  district text NOT NULL DEFAULT '',
  operator text NOT NULL DEFAULT '',
  lat double precision NOT NULL,
  lng double precision NOT NULL,
  last_inspection_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.mines TO anon, authenticated;
GRANT ALL ON public.mines TO service_role;
ALTER TABLE public.mines ENABLE ROW LEVEL SECURITY;
CREATE POLICY "mines readable by everyone" ON public.mines FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.contractors (
  id text PRIMARY KEY,
  name text NOT NULL,
  trade text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'Active',
  since date,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.contractors TO anon, authenticated;
GRANT ALL ON public.contractors TO service_role;
ALTER TABLE public.contractors ENABLE ROW LEVEL SECURITY;
CREATE POLICY "contractors readable by everyone" ON public.contractors FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.contractor_mine_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  contractor_id text NOT NULL REFERENCES public.contractors(id) ON DELETE CASCADE,
  mine_id text NOT NULL REFERENCES public.mines(id) ON DELETE CASCADE,
  blacklisted boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (contractor_id, mine_id)
);
GRANT SELECT ON public.contractor_mine_links TO anon, authenticated;
GRANT ALL ON public.contractor_mine_links TO service_role;
ALTER TABLE public.contractor_mine_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY "contractor links readable by everyone" ON public.contractor_mine_links FOR SELECT TO anon, authenticated USING (true);

CREATE TABLE public.violations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mine_id text NOT NULL REFERENCES public.mines(id) ON DELETE CASCADE,
  contractor_id text REFERENCES public.contractors(id) ON DELETE SET NULL,
  category text NOT NULL,
  severity text NOT NULL,
  description text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'open',
  geotag text,
  photo boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX violations_mine_idx ON public.violations (mine_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.violations TO anon, authenticated;
GRANT ALL ON public.violations TO service_role;
ALTER TABLE public.violations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "violations readable by everyone" ON public.violations FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can file a violation" ON public.violations FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can update violation status" ON public.violations FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.corrective_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  violation_id uuid NOT NULL REFERENCES public.violations(id) ON DELETE CASCADE,
  description text NOT NULL DEFAULT '',
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX corrective_actions_violation_idx ON public.corrective_actions (violation_id);
GRANT SELECT, INSERT, UPDATE ON public.corrective_actions TO anon, authenticated;
GRANT ALL ON public.corrective_actions TO service_role;
ALTER TABLE public.corrective_actions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "corrective actions readable by everyone" ON public.corrective_actions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can raise a corrective action" ON public.corrective_actions FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can update a corrective action" ON public.corrective_actions FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mine_id text NOT NULL REFERENCES public.mines(id) ON DELETE CASCADE,
  violation_id uuid REFERENCES public.violations(id) ON DELETE SET NULL,
  message text NOT NULL,
  level text NOT NULL DEFAULT 'High',
  kind text NOT NULL DEFAULT 'severity',
  status text NOT NULL DEFAULT 'open',
  dedupe_key text UNIQUE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX alerts_status_idx ON public.alerts (status, created_at DESC);
GRANT SELECT, INSERT, UPDATE ON public.alerts TO anon, authenticated;
GRANT ALL ON public.alerts TO service_role;
ALTER TABLE public.alerts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "alerts readable by everyone" ON public.alerts FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can raise an alert" ON public.alerts FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can act on an alert" ON public.alerts FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mine_id text NOT NULL REFERENCES public.mines(id) ON DELETE CASCADE,
  action text NOT NULL,
  hash text NOT NULL,
  actor text NOT NULL DEFAULT 'Regulator',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_mine_idx ON public.audit_log (mine_id, created_at DESC);
GRANT SELECT, INSERT ON public.audit_log TO anon, authenticated;
GRANT ALL ON public.audit_log TO service_role;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY "audit log readable by everyone" ON public.audit_log FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can append to the audit log" ON public.audit_log FOR INSERT TO anon, authenticated WITH CHECK (true);

-- Copilot document library: plain content + source fields
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS content text;
ALTER TABLE public.documents ADD COLUMN IF NOT EXISTS source text;
UPDATE public.documents SET content = COALESCE(content, summary), source = COALESCE(source, code || ' · ' || issuer);
GRANT SELECT ON public.documents TO anon, authenticated;

-- updated_at trigger for alerts
CREATE OR REPLACE FUNCTION public.update_updated_at_column() RETURNS TRIGGER AS $$
BEGIN NEW.updated_at = now(); RETURN NEW; END; $$ LANGUAGE plpgsql SET search_path = public;
CREATE TRIGGER update_alerts_updated_at BEFORE UPDATE ON public.alerts
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Seed mines
INSERT INTO public.mines (id, name, state, district, operator, lat, lng, last_inspection_date) VALUES
('JH-JHR-01','Jharia Deep Seam Colliery','Jharkhand','Dhanbad','Bharat Coking Coal Ltd',23.7402,86.4166, current_date - 145),
('JH-BOK-02','Bokaro West Opencast','Jharkhand','Bokaro','Central Coalfields Ltd',23.7869,85.9560, current_date - 38),
('JH-RAM-03','Ramgarh Rajrappa Block','Jharkhand','Ramgarh','Central Coalfields Ltd',23.6307,85.5155, current_date - 112),
('OD-TAL-04','Talcher Bharatpur Expansion','Odisha','Angul','Mahanadi Coalfields Ltd',20.9490,85.2330, current_date - 94),
('OD-IB-05','Ib Valley Lakhanpur Pit','Odisha','Jharsuguda','Mahanadi Coalfields Ltd',21.8560,83.9060, current_date - 51),
('OD-SUN-06','Sundargarh Hemgir Colliery','Odisha','Sundargarh','Mahanadi Coalfields Ltd',21.9200,83.7500, current_date - 26),
('CG-KOR-07','Korba Gevra North Block','Chhattisgarh','Korba','South Eastern Coalfields Ltd',22.3595,82.7501, current_date - 133),
('CG-RAI-08','Raigarh Mand Basin Mine','Chhattisgarh','Raigarh','South Eastern Coalfields Ltd',21.8974,83.3950, current_date - 67),
('CG-SUR-09','Surguja Bishrampur Seam','Chhattisgarh','Surajpur','South Eastern Coalfields Ltd',23.1970,82.9260, current_date - 31),
('MP-SIN-10','Singrauli Jayant Opencast','Madhya Pradesh','Singrauli','Northern Coalfields Ltd',24.1002,82.6688, current_date - 161),
('MP-CHH-11','Pench Kanhan Underground','Madhya Pradesh','Chhindwara','Western Coalfields Ltd',22.0574,78.9382, current_date - 58),
('WB-RAN-12','Raniganj Kunustoria Colliery','West Bengal','Paschim Bardhaman','Eastern Coalfields Ltd',23.6167,87.1167, current_date - 19);

-- Seed contractors
INSERT INTO public.contractors (id, name, trade, status, since) VALUES
('CTR-4417','Mahaveer Earthmovers Pvt Ltd','Overburden removal & haulage','Blacklisted','2019-04-11'),
('CTR-2093','Sundar Drilling & Blasting Co.','Drilling, blasting, explosives handling','Restricted','2016-08-02'),
('CTR-7756','Konark Mine Services','Conveyor maintenance & electricals','Active','2021-01-19'),
('CTR-1188','Bharat Rock Excavations','Opencast excavation','Blacklisted','2014-06-30'),
('CTR-5321','Deccan Labour Supply Agency','Contract workforce deployment','Restricted','2018-11-05'),
('CTR-3670','Ganga Transport Syndicate','Coal despatch & road transport','Active','2020-02-14'),
('CTR-9042','Vindhya Slope Stability Engineers','Highwall & dump slope monitoring','Active','2022-07-08'),
('CTR-6614','Ashok Ventilation Works','Underground ventilation & gas monitoring','Active','2017-03-22');

-- Seed contractor deployments (blacklisted flag marks site-level bans)
INSERT INTO public.contractor_mine_links (contractor_id, mine_id, blacklisted) VALUES
('CTR-4417','CG-KOR-07',false),('CTR-4417','MP-SIN-10',true),('CTR-4417','OD-TAL-04',false),
('CTR-2093','JH-JHR-01',false),('CTR-2093','JH-RAM-03',false),
('CTR-7756','OD-IB-05',false),('CTR-7756','OD-SUN-06',false),('CTR-7756','OD-TAL-04',false),
('CTR-1188','CG-RAI-08',true),('CTR-1188','WB-RAN-12',false),
('CTR-5321','MP-CHH-11',false),('CTR-5321','MP-SIN-10',false),('CTR-5321','CG-SUR-09',false),
('CTR-3670','JH-BOK-02',false),('CTR-3670','WB-RAN-12',false),
('CTR-9042','MP-SIN-10',false),('CTR-9042','CG-KOR-07',false),('CTR-9042','JH-RAM-03',false),
('CTR-6614','JH-JHR-01',false),('CTR-6614','MP-CHH-11',false);