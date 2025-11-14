import pandas as pd

df = pd.read_csv(r"C:\Users\HP\Desktop\peer study\Peer_Study_Matchmaker\backend\model\peer_study_dataset_final.csv")
df.to_json(r"C:\Users\HP\Desktop\peer study\Peer_Study_Matchmaker\backend\model\students_dataset.json", orient="records")
