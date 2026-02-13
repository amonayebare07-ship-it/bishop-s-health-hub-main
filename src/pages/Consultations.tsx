import { useEffect, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import DashboardLayout from '@/components/layout/DashboardLayout';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { toast } from 'sonner';
import { format } from 'date-fns';
import { Plus, Loader2 } from 'lucide-react';

export default function Consultations() {
  const { user } = useAuth();
  const [visits, setVisits] = useState<any[]>([]);
  const [profiles, setProfiles] = useState<Record<string, any>>({});
  const [selectedVisit, setSelectedVisit] = useState<any>(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ symptoms: '', diagnosis: '', treatment: '', prescription: '', notes: '', follow_up_date: '' });

  useEffect(() => { loadVisits(); }, []);

  async function loadVisits() {
    const { data } = await supabase.from('visits').select('*').eq('status', 'in_consultation').order('created_at', { ascending: true });
    setVisits(data || []);
    if (data && data.length > 0) {
      const ids = [...new Set(data.map(v => v.patient_id))];
      const { data: profs } = await supabase.from('profiles').select('*').in('user_id', ids);
      const map: Record<string, any> = {};
      profs?.forEach(p => { map[p.user_id] = p; });
      setProfiles(map);
    }
  }

  async function saveRecord(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedVisit || !user) return;
    setLoading(true);
    try {
      const { error } = await supabase.from('medical_records').insert({
        visit_id: selectedVisit.id,
        patient_id: selectedVisit.patient_id,
        staff_id: user.id,
        ...form,
        follow_up_date: form.follow_up_date || null,
      });
      if (error) throw error;
      await supabase.from('visits').update({ status: 'completed', check_out_time: new Date().toISOString() }).eq('id', selectedVisit.id);
      toast.success('Medical record saved and visit completed.');
      setOpen(false);
      setForm({ symptoms: '', diagnosis: '', treatment: '', prescription: '', notes: '', follow_up_date: '' });
      loadVisits();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <DashboardLayout>
      <div className="animate-fade-in">
        <h1 className="font-serif text-3xl font-bold mb-2">Active Consultations</h1>
        <p className="text-muted-foreground mb-8">Record diagnoses and prescriptions for patients currently in consultation</p>

        {visits.length === 0 ? (
          <div className="text-center py-16 bg-card rounded-xl border border-border">
            <p className="text-muted-foreground">No active consultations. Start one from the Patient Queue.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {visits.map(visit => {
              const profile = profiles[visit.patient_id];
              return (
                <Card key={visit.id} className="hover:shadow-md transition-shadow">
                  <CardHeader>
                    <div className="flex items-start justify-between">
                      <CardTitle className="text-lg">{profile?.full_name || 'Unknown'}</CardTitle>
                      <Badge variant="outline" className="bg-info/10 text-info border-info/30">In Consultation</Badge>
                    </div>
                    {profile?.student_id && <p className="text-sm text-muted-foreground">{profile.student_id}</p>}
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm mb-2"><strong>Complaint:</strong> {visit.chief_complaint}</p>
                    <p className="text-xs text-muted-foreground mb-4">Checked in at {format(new Date(visit.check_in_time), 'HH:mm')}</p>
                    <Dialog open={open && selectedVisit?.id === visit.id} onOpenChange={(o) => { setOpen(o); if (o) setSelectedVisit(visit); }}>
                      <DialogTrigger asChild>
                        <Button className="w-full" onClick={() => setSelectedVisit(visit)}>
                          <Plus className="w-4 h-4 mr-2" /> Record Consultation
                        </Button>
                      </DialogTrigger>
                      <DialogContent className="max-w-lg">
                        <DialogHeader>
                          <DialogTitle>Medical Record — {profile?.full_name}</DialogTitle>
                        </DialogHeader>
                        <form onSubmit={saveRecord} className="space-y-4">
                          <div className="space-y-2">
                            <Label>Symptoms</Label>
                            <Textarea value={form.symptoms} onChange={e => setForm({...form, symptoms: e.target.value})} placeholder="Observed symptoms" />
                          </div>
                          <div className="space-y-2">
                            <Label>Diagnosis</Label>
                            <Input value={form.diagnosis} onChange={e => setForm({...form, diagnosis: e.target.value})} placeholder="Diagnosis" />
                          </div>
                          <div className="space-y-2">
                            <Label>Treatment</Label>
                            <Textarea value={form.treatment} onChange={e => setForm({...form, treatment: e.target.value})} placeholder="Treatment administered" />
                          </div>
                          <div className="space-y-2">
                            <Label>Prescription</Label>
                            <Textarea value={form.prescription} onChange={e => setForm({...form, prescription: e.target.value})} placeholder="Prescribed medication" />
                          </div>
                          <div className="space-y-2">
                            <Label>Follow-up Date</Label>
                            <Input type="date" value={form.follow_up_date} onChange={e => setForm({...form, follow_up_date: e.target.value})} />
                          </div>
                          <div className="space-y-2">
                            <Label>Additional Notes</Label>
                            <Textarea value={form.notes} onChange={e => setForm({...form, notes: e.target.value})} placeholder="Any additional notes" />
                          </div>
                          <Button type="submit" className="w-full" disabled={loading}>
                            {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />} Save & Complete
                          </Button>
                        </form>
                      </DialogContent>
                    </Dialog>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </DashboardLayout>
  );
}
