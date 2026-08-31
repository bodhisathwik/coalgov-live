CREATE TABLE public.grievances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mine_id text NOT NULL REFERENCES public.mines(id),
  category text NOT NULL,
  description text NOT NULL DEFAULT '',
  is_anonymous boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'Open',
  sla_deadline timestamptz NOT NULL DEFAULT now() + interval '7 days',
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.grievances TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.grievances TO anon;
GRANT ALL ON public.grievances TO service_role;
ALTER TABLE public.grievances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "grievances readable by everyone" ON public.grievances FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can file a grievance" ON public.grievances FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can update a grievance" ON public.grievances FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER update_grievances_updated_at BEFORE UPDATE ON public.grievances FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.approval_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  related_type text NOT NULL,
  related_id text NOT NULL,
  mine_id text REFERENCES public.mines(id),
  title text NOT NULL DEFAULT '',
  current_step integer NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'Pending',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (related_type, related_id)
);
GRANT SELECT, INSERT, UPDATE ON public.approval_requests TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.approval_requests TO anon;
GRANT ALL ON public.approval_requests TO service_role;
ALTER TABLE public.approval_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "approval requests readable by everyone" ON public.approval_requests FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can raise an approval request" ON public.approval_requests FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can update an approval request" ON public.approval_requests FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
CREATE TRIGGER update_approval_requests_updated_at BEFORE UPDATE ON public.approval_requests FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE TABLE public.approval_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  approval_request_id uuid NOT NULL REFERENCES public.approval_requests(id) ON DELETE CASCADE,
  step_order integer NOT NULL,
  approver_role text NOT NULL,
  status text NOT NULL DEFAULT 'Pending',
  comment text,
  actioned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (approval_request_id, step_order)
);
GRANT SELECT, INSERT, UPDATE ON public.approval_steps TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.approval_steps TO anon;
GRANT ALL ON public.approval_steps TO service_role;
ALTER TABLE public.approval_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY "approval steps readable by everyone" ON public.approval_steps FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY "anyone can create an approval step" ON public.approval_steps FOR INSERT TO anon, authenticated WITH CHECK (true);
CREATE POLICY "anyone can update an approval step" ON public.approval_steps FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

CREATE TABLE public.dmf_funds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subsidiary_name text NOT NULL,
  allocated_amount numeric NOT NULL DEFAULT 0,
  utilized_amount numeric NOT NULL DEFAULT 0,
  period text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.dmf_funds TO authenticated;
GRANT SELECT ON public.dmf_funds TO anon;
GRANT ALL ON public.dmf_funds TO service_role;
ALTER TABLE public.dmf_funds ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fund figures readable by everyone" ON public.dmf_funds FOR SELECT TO anon, authenticated USING (true);

INSERT INTO public.dmf_funds (subsidiary_name, allocated_amount, utilized_amount, period) VALUES
  ('Bharat Coalfields (Jharkhand)', 4820, 3410, 'FY 2025-26'),
  ('Mahanadi Basin Coal (Odisha)', 5240, 4610, 'FY 2025-26'),
  ('Korba Coal Region (Chhattisgarh)', 3960, 2180, 'FY 2025-26'),
  ('Vindhya Coalfields (Madhya Pradesh)', 2870, 2395, 'FY 2025-26'),
  ('Raniganj Eastern Coal (West Bengal)', 2140, 985, 'FY 2025-26');