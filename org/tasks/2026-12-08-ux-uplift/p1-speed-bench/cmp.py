import json,sys
def load(n): return json.load(open(f'./{n}.json'))
for rtt in ['40ms','100ms']:
  b=load('before-'+rtt); a=load('after-'+rtt)
  bs=load('before-40ms-soft')['soft'] if rtt=='40ms' else b['soft']
  print(f'== RTT {rtt}  (ttfb/fcp/lcp ms, before -> after)')
  for dev in ['desktop','iphone14']:
    for r in b['hard'][dev]:
      x,y=b['hard'][dev][r],a['hard'][dev][r]
      print(f'{dev:8} {r:16}',' '.join(f"{k} {x[k]:>4}->{y[k]:<4}" for k in ['ttfb','fcp','lcp']))
  for r in a['soft']:
    print(f'soft {r:8} feedback {bs[r]["feedback"]:>4}->{a["soft"][r]["feedback"]:<4} content {bs[r]["content"]:>4}->{a["soft"][r]["content"]}')
