"""Regression checks for the public four-class data contract."""
import copy,json,unittest
import paths
from review_snapshot import validate

class PublicSnapshotTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):cls.data=json.loads(paths.SNAPSHOT.read_text(encoding='utf-8-sig'))
    def test_saved_comparison_totals(self):
        report=validate(self.data)
        self.assertEqual((report['pairs'],report['projects'],report['countries']),(105,24,10))
        self.assertEqual(sum(report['classes_checked'].values()),105)
        self.assertEqual(set(report['classes_checked']),{'Negligible','Modest','Substantial','High'})
        self.assertEqual((report['a_b_agreement'],report['reviewed']),(50,57))
    def test_old_scale_or_mismatched_label_is_rejected(self):
        for number in (0,5,6):
            d=copy.deepcopy(self.data);d['cases'][0]['results']['a']['rating_score']=number
            with self.assertRaises(AssertionError):validate(d)
    def test_cross_country_source_link_is_rejected(self):
        d=copy.deepcopy(self.data);d['cases'][0]['iso3']='ZZZ'
        with self.assertRaises(AssertionError):validate(d)
    def test_fabricated_quotation_is_rejected(self):
        d=copy.deepcopy(self.data);d['cases'][0]['results']['a']['citations'][0]['quote']='Fabricated content absent from every supplied document.'
        with self.assertRaises(AssertionError):validate(d)
    def test_reviewed_and_retained_records_are_complete(self):
        for c in self.data['cases']:
            if c['final_basis']=='adjudicated':self.assertEqual(c['results']['judge']['rating_score'],c['results']['final']['rating_score'])
            else:
                f=c['results']['final'];self.assertIn('Assessor A:',f['justification']);self.assertIn('Assessor B:',f['justification'])
                self.assertEqual({q['assessor_role'] for q in f['citations']},{'assessor_a','assessor_b'})

if __name__=='__main__':unittest.main()
