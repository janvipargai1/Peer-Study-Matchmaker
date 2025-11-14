import numpy as np
from sklearn.metrics.pairwise import cosine_similarity


def build_subject_vector(strong_subjects, help_subjects, all_subjects):
    """
    Convert student's subjects into a binary vector.
    strong = 1
    help = -1
    not selected = 0
    """
    vec = []

    for s in all_subjects:
        if s in strong_subjects:
            vec.append(1)
        elif s in help_subjects:
            vec.append(-1)
        else:
            vec.append(0)

    return np.array(vec, dtype=float)


def compute_similarity(input_vec, matrix):
    """
    Returns cosine similarity % for all candidates.
    """
    if len(matrix) == 0:
        return np.array([])

    sims = cosine_similarity([input_vec], matrix)[0]
    sims = np.nan_to_num(sims)
    sims = sims * 100  # Convert to %
    return sims


def get_top_matches(input_student, all_students):
    """
    input_student: { strongSubjects: [], helpSubjects: [] }
    all_students: list of students from DB/CSV
    """
    # ----- ALL SUBJECTS (common index order) -----
    all_subjects = sorted(
        list(
            set(
                s
                for stu in all_students
                for lst in (stu["strongSubjects"] + stu["helpSubjects"])
                for s in ([lst] if isinstance(lst, str) else list(lst))
            )
        )
    )

    # ----- Build matrix for all candidates -----
    matrix = []
    names = []

    for s in all_students:
        vec = build_subject_vector(s["strongSubjects"], s["helpSubjects"], all_subjects)
        matrix.append(vec)
        names.append(s["firstName"] + " " + s["lastName"])

    matrix = np.array(matrix)

    # ----- Vector for INPUT student -----
    input_vec = build_subject_vector(
        input_student["strongSubjects"],
        input_student["helpSubjects"],
        all_subjects,
    )

    # ----- Similarity -----
    similarity_scores = compute_similarity(input_vec, matrix)

    # ----- Sort -----
    ranked = sorted(
        zip(names, similarity_scores),
        key=lambda x: x[1],
        reverse=True,
    )

    return ranked[:5]
