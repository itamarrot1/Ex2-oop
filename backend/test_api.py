import urllib.request
import json

def test():
    # 1. Login as lecturer
    req = urllib.request.Request('http://127.0.0.1:8000/api/auth/login/',
        data=json.dumps({'username': 'lecturer1', 'password': 'password123'}).encode(),
        headers={'Content-Type': 'application/json'})
    res = urllib.request.urlopen(req)
    tokens = json.loads(res.read().decode())
    token = tokens['access']
    print('✅ Lecturer login OK!')

    # 2. Use the latest lecture of course 1 (create Lecture 1 if there is none)
    req = urllib.request.Request('http://127.0.0.1:8000/api/lectures/?course_id=1',
        headers={'Authorization': f'Bearer {token}'})
    lectures = json.loads(urllib.request.urlopen(req).read().decode())
    if lectures:
        lecture = max(lectures, key=lambda l: l['number'])
    else:
        req = urllib.request.Request('http://127.0.0.1:8000/api/lectures/',
            data=json.dumps({'course': 1, 'number': 1, 'date': '2026-01-01', 'topic': 'Test lecture'}).encode(),
            headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'})
        lecture = json.loads(urllib.request.urlopen(req).read().decode())
    print(f'✅ Using lecture {lecture["number"]} (id {lecture["id"]})')

    # 3. Start attendance session for that lecture
    req = urllib.request.Request('http://127.0.0.1:8000/api/attendance/start-session/',
        data=json.dumps({'lecture_id': lecture['id']}).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'})
    res = urllib.request.urlopen(req)
    session = json.loads(res.read().decode())
    sound_token = session['sound_token']
    print(f'✅ Attendance session created with sound token: {sound_token}')

    # 3. Login as student1
    req = urllib.request.Request('http://127.0.0.1:8000/api/auth/login/',
        data=json.dumps({'username': 'student1', 'password': 'password123'}).encode(),
        headers={'Content-Type': 'application/json'})
    res = urllib.request.urlopen(req)
    s_token = json.loads(res.read().decode())['access']
    print('✅ Student login OK!')

    # 4. Sign attendance via sound token
    req = urllib.request.Request('http://127.0.0.1:8000/api/attendance/sign-sound/',
        data=json.dumps({'token': sound_token}).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {s_token}'})
    res = urllib.request.urlopen(req)
    sign_res = json.loads(res.read().decode())
    print(f'✅ Sign attendance result: {sign_res}')

    # 5. Student submits homework
    req = urllib.request.Request('http://127.0.0.1:8000/api/submissions/',
        data=json.dumps({
            'assignment': 1,
            'code_content': 'class Strategy:\n    def execute(self):\n        return 42\n\nclass Context:\n    def __init__(self, strat):\n        self.strat = strat\n    def run(self):\n        return self.strat.execute()'
        }).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {s_token}'})
    res = urllib.request.urlopen(req)
    sub_res = json.loads(res.read().decode())
    print(f'✅ Submission OK! Score: {sub_res.get("score")}')
    print(f'✅ AI Review generated:\n{sub_res.get("llm_feedback")[:200]}...\n')

    # 6. Anonymous comparison
    req = urllib.request.Request('http://127.0.0.1:8000/api/submissions/compare/1/',
        headers={'Authorization': f'Bearer {s_token}'})
    res = urllib.request.urlopen(req)
    comp_res = json.loads(res.read().decode())
    print(f'✅ Anonymous compare OK! Submissions: {len(comp_res.get("submissions", []))}')

    # 7. Lecture Summary Generation
    req = urllib.request.Request('http://127.0.0.1:8000/api/summaries/generate/',
        data=json.dumps({
            'course_id': 1,
            'topic': 'Design Patterns & Vibe Coding',
            'notes': 'Today we covered the Strategy and Observer design patterns. We discussed when to decouple algorithms from client execution. Next class we will cover Factory and Singleton.'
        }).encode(),
        headers={'Content-Type': 'application/json', 'Authorization': f'Bearer {token}'})
    res = urllib.request.urlopen(req)
    sum_res = json.loads(res.read().decode())
    print(f'✅ Lecture Summary generation OK! ID: {sum_res.get("id")}')

    # 8. CSV Export
    req = urllib.request.Request('http://127.0.0.1:8000/api/attendance/export/1/',
        headers={'Authorization': f'Bearer {token}'})
    res = urllib.request.urlopen(req)
    csv_data = res.read().decode()
    print(f'✅ Attendance CSV export OK! First line: {csv_data.splitlines()[0]}')
    print('ALL INTEGRATION TESTS PASSED!')

if __name__ == '__main__':
    test()
